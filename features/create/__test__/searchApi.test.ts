/**
 * @jest-environment node
 */
jest.mock('next-auth', () => ({ getServerSession: jest.fn() }));
jest.mock('@/shared/auth/authOptions', () => ({ authOptions: {} }));

import { getServerSession } from 'next-auth';
import handler from '@/pages/api/books/search';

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

describe('GET /api/books/search', () => {
	const fetchMock = jest.fn();

	beforeEach(() => {
		process.env.KAKAO_REST_API_KEY = 'kakao-key';
		global.fetch = fetchMock as unknown as typeof fetch;
		fetchMock.mockReset();
		(getServerSession as jest.Mock).mockResolvedValue({ user: { name: 'a' } });
		jest.spyOn(console, 'error').mockImplementation(() => {});
	});

	afterEach(() => jest.restoreAllMocks());

	it('카카오 응답을 기존 검색 결과 형식(items)으로 바꿔서 돌려준다', async () => {
		fetchMock.mockResolvedValue({
			ok: true,
			status: 200,
			json: async () => ({
				meta: { total_count: 1 },
				documents: [
					{
						title: '미움받을 용기',
						contents: '소개',
						url: 'https://search.daum.net/x',
						isbn: '8996991341 9788996991342',
						datetime: '2014-11-17T00:00:00.000+09:00',
						authors: ['기시미 이치로', '고가 후미타케'],
						publisher: '인플루엔셜',
						thumbnail: 'https://search1.kakaocdn.net/thumb/c.jpg',
					},
				],
			}),
		});

		const res = createRes();
		await handler(
			{ method: 'GET', query: { query: ' 미움받을 용기 ' } } as any,
			res,
		);

		expect(res.statusCode).toBe(200);
		expect(res.body).toEqual({
			items: [
				{
					title: '미움받을 용기',
					author: '기시미 이치로, 고가 후미타케',
					publisher: '인플루엔셜',
					isbn: '8996991341 9788996991342',
					pubdate: '20141117',
					image: 'https://search1.kakaocdn.net/thumb/c.jpg',
					description: '소개',
					link: 'https://search.daum.net/x',
				},
			],
		});

		const [url, init] = fetchMock.mock.calls[0];
		const parsed = new URL(url);
		expect(`${parsed.origin}${parsed.pathname}`).toBe(
			'https://dapi.kakao.com/v3/search/book',
		);
		expect(parsed.searchParams.get('query')).toBe('미움받을 용기');
		expect(parsed.searchParams.get('size')).toBe('10');
		expect(init.headers).toEqual({ Authorization: 'KakaoAK kakao-key' });
	});

	it('빈 출판일·저자는 빈 문자열로 처리한다', async () => {
		fetchMock.mockResolvedValue({
			ok: true,
			status: 200,
			json: async () => ({ documents: [{ title: '책', datetime: '' }] }),
		});
		const res = createRes();
		await handler({ method: 'GET', query: { query: '책' } } as any, res);
		expect(res.body.items[0]).toMatchObject({
			author: '',
			pubdate: '',
			image: '',
			isbn: '',
		});
	});

	it('로그인하지 않으면 401, 검색어가 잘못되면 400', async () => {
		(getServerSession as jest.Mock).mockResolvedValueOnce(null);
		let res = createRes();
		await handler({ method: 'GET', query: { query: '책' } } as any, res);
		expect(res.statusCode).toBe(401);

		for (const query of [undefined, '   ', 'a'.repeat(101), ['a', 'b']]) {
			res = createRes();
			await handler({ method: 'GET', query: { query } } as any, res);
			expect(res.statusCode).toBe(400);
		}
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('카카오가 실패하면 본문을 노출하지 않고 502', async () => {
		fetchMock.mockResolvedValue({
			ok: false,
			status: 401,
			json: async () => ({}),
		});
		const res = createRes();
		await handler({ method: 'GET', query: { query: '책' } } as any, res);
		expect(res.statusCode).toBe(502);
		expect(res.body).toEqual({ message: 'Book search failed' });
	});

	it('카카오 키가 없으면 500', async () => {
		delete process.env.KAKAO_REST_API_KEY;
		const res = createRes();
		await handler({ method: 'GET', query: { query: '책' } } as any, res);
		expect(res.statusCode).toBe(500);
		expect(fetchMock).not.toHaveBeenCalled();
	});
});
