/**
 * @jest-environment node
 */
jest.mock('next-auth', () => ({ getServerSession: jest.fn() }));
jest.mock('@/shared/auth/authOptions', () => ({ authOptions: {} }));
const mockSend = jest.fn();
jest.mock('@/processes/user/lib/ddbDocClient', () => ({
	ddbDocClient: { send: (...args: unknown[]) => mockSend(...args) },
}));

import { getServerSession } from 'next-auth';
import {
	ConditionalCheckFailedException,
	GetItemCommand,
	UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import handler from '@/pages/api/log/sentence';

const createRes = () => {
	const res: any = { statusCode: 200, headers: {}, body: undefined };
	res.status = (code: number) => {
		res.statusCode = code;
		return res;
	};
	res.json = (body: unknown) => {
		res.body = body;
		return res;
	};
	res.setHeader = (key: string, value: string) => {
		res.headers[key] = value;
	};
	return res;
};

const storedItem = {
	Item: {
		Contents: {
			L: [
				{ M: { SentenceID: { S: 's1' }, Content: { S: '첫 문장' } } },
				{ M: { SentenceID: { S: 's2' }, Content: { S: '두 번째 문장' } } },
			],
		},
	},
};

const body = (extra: Record<string, unknown> = {}) => ({
	bookIsbn: '9788937460449',
	sentenceId: 's2',
	content: '  고친 문장  ',
	...extra,
});

describe('PATCH /api/log/sentence', () => {
	beforeEach(() => {
		mockSend.mockReset();
		(getServerSession as jest.Mock).mockResolvedValue({
			user: { name: 'a' },
			userId: 'google-sub-1',
		});
		jest.spyOn(console, 'error').mockImplementation(() => {});
	});

	afterEach(() => jest.restoreAllMocks());

	it('세션 사용자의 문장을 찾아 그 자리의 내용만 바꾼다', async () => {
		mockSend.mockResolvedValueOnce(storedItem).mockResolvedValueOnce({});
		const res = createRes();
		await handler({ method: 'PATCH', body: body() } as any, res);

		expect(res.statusCode).toBe(200);
		expect(res.body.data).toEqual({ sentenceId: 's2', content: '고친 문장' });

		const [getCommand, updateCommand] = mockSend.mock.calls.map(c => c[0]);
		expect(getCommand).toBeInstanceOf(GetItemCommand);
		expect(getCommand.input.Key).toEqual({
			UserId: { S: 'google-sub-1' },
			BookId: { S: '9788937460449' },
		});
		expect(updateCommand).toBeInstanceOf(UpdateItemCommand);
		expect(updateCommand.input.UpdateExpression).toContain(
			'Contents[1].Content = :content',
		);
		// 그 사이 목록이 바뀌었으면 다른 문장을 덮어쓰지 않도록 조건 확인
		expect(updateCommand.input.ConditionExpression).toBe(
			'Contents[1].SentenceID = :sentenceId',
		);
		expect(updateCommand.input.ExpressionAttributeValues[':content']).toEqual({
			S: '고친 문장',
		});
		// 작성 시각(Timestamp)은 건드리지 않음
		expect(updateCommand.input.UpdateExpression).not.toContain('Timestamp');
	});

	it('PATCH 이외의 요청은 405, 로그인하지 않으면 401', async () => {
		let res = createRes();
		await handler({ method: 'POST', body: body() } as any, res);
		expect(res.statusCode).toBe(405);

		(getServerSession as jest.Mock).mockResolvedValueOnce(null);
		res = createRes();
		await handler({ method: 'PATCH', body: body() } as any, res);
		expect(res.statusCode).toBe(401);
		expect(mockSend).not.toHaveBeenCalled();
	});

	it('잘못된 요청이나 길이(2~500자)를 벗어난 문장은 400', async () => {
		for (const invalid of [
			body({ bookIsbn: '' }),
			body({ sentenceId: 3 }),
			body({ content: undefined }),
			body({ content: ' a ' }),
			body({ content: 'a'.repeat(501) }),
		]) {
			const res = createRes();
			await handler({ method: 'PATCH', body: invalid } as any, res);
			expect(res.statusCode).toBe(400);
		}
		expect(mockSend).not.toHaveBeenCalled();
	});

	it('문장이 없으면 404', async () => {
		mockSend.mockResolvedValueOnce(storedItem);
		const res = createRes();
		await handler(
			{ method: 'PATCH', body: body({ sentenceId: 'missing' }) } as any,
			res,
		);
		expect(res.statusCode).toBe(404);
		expect(mockSend).toHaveBeenCalledTimes(1);
	});

	it('그 사이 문장이 바뀌었으면 409', async () => {
		mockSend.mockResolvedValueOnce(storedItem).mockRejectedValueOnce(
			new ConditionalCheckFailedException({
				message: 'The conditional request failed',
				$metadata: {},
			}),
		);
		const res = createRes();
		await handler({ method: 'PATCH', body: body() } as any, res);
		expect(res.statusCode).toBe(409);
	});

	it('DB 오류는 내용을 노출하지 않고 500', async () => {
		mockSend.mockRejectedValueOnce(new Error('boom'));
		const res = createRes();
		await handler({ method: 'PATCH', body: body() } as any, res);
		expect(res.statusCode).toBe(500);
		expect(res.body).toEqual({ message: 'Failed to update sentence' });
	});
});
