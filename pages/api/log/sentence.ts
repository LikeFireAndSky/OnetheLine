// pages/api/log/sentence.ts - 문장 수정
import { ddbDocClient } from '@/processes/user/lib/ddbDocClient';
import {
	ConditionalCheckFailedException,
	GetItemCommand,
	UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/shared/auth/authOptions';

const TABLE_NAME = 'LOG_ARCHIVE_BY_USER';
const SENTENCE_MIN_LENGTH = 2;
const SENTENCE_MAX_LENGTH = 500;

const isConditionalCheckFailed = (error: unknown): boolean =>
	error instanceof ConditionalCheckFailedException ||
	(error instanceof Error && error.name === 'ConditionalCheckFailedException');

export default async function handler(
	req: NextApiRequest,
	res: NextApiResponse,
) {
	if (req.method !== 'PATCH') {
		res.setHeader('Allow', 'PATCH');
		return res.status(405).json({ message: 'Method not allowed' });
	}

	// 내 문장만 수정할 수 있도록 사용자는 세션에서만 가져옴
	const session = await getServerSession(req, res, authOptions);
	if (!session || !session.user || !session.userId) {
		return res.status(401).json({ message: 'Unauthorized' });
	}
	const userId = session.userId;

	const { bookIsbn, sentenceId, content } = req.body ?? {};
	if (
		typeof bookIsbn !== 'string' ||
		bookIsbn.length === 0 ||
		typeof sentenceId !== 'string' ||
		sentenceId.length === 0 ||
		typeof content !== 'string'
	) {
		return res.status(400).json({ message: 'Invalid request body' });
	}
	const trimmedContent = content.trim();
	if (
		trimmedContent.length < SENTENCE_MIN_LENGTH ||
		trimmedContent.length > SENTENCE_MAX_LENGTH
	) {
		return res.status(400).json({ message: 'Invalid sentence length' });
	}

	const key = {
		UserId: { S: userId },
		BookId: { S: bookIsbn },
	};

	try {
		// 수정할 문장이 목록의 몇 번째인지 찾음
		const { Item } = await ddbDocClient.send(
			new GetItemCommand({
				TableName: TABLE_NAME,
				Key: key,
				ProjectionExpression: 'Contents',
			}),
		);
		const contents = Item?.Contents?.L ?? [];
		const index = contents.findIndex(
			item => item.M?.SentenceID?.S === sentenceId,
		);
		if (index < 0) {
			return res.status(404).json({ message: 'Sentence not found' });
		}

		// 그 사이 목록이 바뀌었다면(삭제 등) 다른 문장을 덮어쓰지 않도록 같은 문장일 때만 수정
		// 작성 시각(Timestamp)은 그대로 두어 기록 달력의 날짜가 바뀌지 않게 함
		await ddbDocClient.send(
			new UpdateItemCommand({
				TableName: TABLE_NAME,
				Key: key,
				UpdateExpression: `SET Contents[${index}].Content = :content, Contents[${index}].UpdatedAt = :updatedAt`,
				ConditionExpression: `Contents[${index}].SentenceID = :sentenceId`,
				ExpressionAttributeValues: {
					':content': { S: trimmedContent },
					':updatedAt': { N: Date.now().toString() },
					':sentenceId': { S: sentenceId },
				},
			}),
		);

		return res.status(200).json({
			message: 'Sentence updated successfully',
			data: { sentenceId, content: trimmedContent },
		});
	} catch (error) {
		if (isConditionalCheckFailed(error)) {
			return res
				.status(409)
				.json({ message: 'Sentence was changed. Please refresh.' });
		}
		console.error(
			'Failed to update sentence',
			error instanceof Error ? error.name : 'UnknownError',
		);
		return res.status(500).json({ message: 'Failed to update sentence' });
	}
}
