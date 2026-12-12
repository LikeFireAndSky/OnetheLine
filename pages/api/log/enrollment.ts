import { ddbDocClient } from '@/processes/user/lib/ddbDocClient';
import {
	UpdateItemCommand,
	UpdateItemCommandInput,
} from '@aws-sdk/client-dynamodb';
import { randomUUID } from 'crypto';
import { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/shared/auth/authOptions';
import { updateUserStatisticsOnAdd } from '@/processes/user/lib/updateUserStatisticsOnAdd';

const SENTENCE_MIN_LENGTH = 2;
const SENTENCE_MAX_LENGTH = 500;

const isText = (value: unknown): value is string =>
	typeof value === 'string' && value.trim().length > 0;

export default async function handler(
	req: NextApiRequest,
	res: NextApiResponse,
) {
	// POST가 아닌 요청은 즉시 거부
	if (req.method !== 'POST') {
		return res.status(405).json({ message: 'Method not allowed' });
	}

	// NextAuth를 통해 세션을 가져오고, 세션이 없으면 Unauthorized 반환
	const session = await getServerSession(req, res, authOptions);
	if (!session || !session.user) {
		return res.status(401).json({ message: 'Unauthorized' });
	}

	// 세션에서 사용자 ID 추출
	const { userId } = session;

	// 요청 본문에서 필요한 필드 추출 및 유효성 검사
	const {
		bookTitle,
		bookIsbn,
		category,
		sentence,
		bookAuthor,
		bookPublisher,
		bookPublishedDate,
	} = req.body;
	// 출판사/출판일은 책 검색 결과에 없을 수 있으므로 필수가 아님 (없으면 빈 문자열로 저장)
	if (
		!userId ||
		!isText(bookTitle) ||
		!isText(category) ||
		!isText(sentence) ||
		!isText(bookIsbn) ||
		!isText(bookAuthor)
	) {
		return res.status(400).json({
			message:
				'Missing required fields: bookTitle, bookIsbn, bookAuthor, category, or sentence',
		});
	}
	const trimmedSentence = sentence.trim();
	if (
		trimmedSentence.length < SENTENCE_MIN_LENGTH ||
		trimmedSentence.length > SENTENCE_MAX_LENGTH
	) {
		return res.status(400).json({ message: 'Invalid sentence length' });
	}
	const publisher = typeof bookPublisher === 'string' ? bookPublisher : '';
	const publishedDate =
		typeof bookPublishedDate === 'string' ? bookPublishedDate : '';

	// 고유 문장 ID 생성 및 타임스탬프 설정
	const sentenceId = randomUUID();
	const timestamp = Date.now();
	const lastUpdatedTime = timestamp.toString();

	// DynamoDB UpdateItem 파라미터 설정 (UpdateExpression과 AttributeValues 정의)
	const updateParams: UpdateItemCommandInput = {
		TableName: 'LOG_ARCHIVE_BY_USER',
		Key: {
			UserId: { S: userId },
			BookId: { S: bookIsbn },
		},
		UpdateExpression:
			'SET Contents = list_append(if_not_exists(Contents, :emptyList), :newContent), Category = :category, BookTitle = :bookTitle, BookAuthor = :bookAuthor, BookPublisher = :bookPublisher, LastUpdated = :lastUpdatedTime, BookPublishedDate = :bookPublishedDate',
		ExpressionAttributeValues: {
			':newContent': {
				L: [
					{
						M: {
							SentenceID: { S: sentenceId },
							Content: { S: trimmedSentence },
							Timestamp: { N: timestamp.toString() },
						},
					},
				],
			},
			':emptyList': { L: [] },
			':category': { S: category },
			':bookTitle': { S: bookTitle },
			':bookAuthor': { S: bookAuthor },
			':bookPublisher': { S: publisher },
			':lastUpdatedTime': { N: lastUpdatedTime },
			':bookPublishedDate': { S: publishedDate },
		},
		ReturnValues: 'ALL_NEW',
	};

	try {
		// 1️⃣ 문장을 LOG_ARCHIVE_BY_USER에 저장
		const updateResponse = await ddbDocClient.send(
			new UpdateItemCommand(updateParams),
		);

		// 2️⃣ 📊 통계 테이블 업데이트 추가
		await updateUserStatisticsOnAdd({
			userId,
			category,
			bookIsbn,
			bookTitle,
			timestamp,
		});

		// 3️⃣ 응답 반환
		return res.status(200).json({
			message: 'Sentence added successfully',
			data: { updatedData: updateResponse.Attributes },
		});
	} catch (error) {
		console.error('Failed to save sentence:', error);
		return res.status(500).json({ message: 'Failed to save sentence' });
	}
}
