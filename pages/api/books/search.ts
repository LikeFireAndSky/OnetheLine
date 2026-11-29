// pages/api/books/search.ts
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/shared/auth/authOptions';
import { searchKakaoBooks } from '@/shared/api/kakaoBookSearch';

const MAX_QUERY_LENGTH = 100;

export default async function handler(
	req: NextApiRequest,
	res: NextApiResponse,
) {
	// GET 요청만 허용
	if (req.method !== 'GET') {
		res.setHeader('Allow', 'GET');
		return res.status(405).json({ message: 'Method Not Allowed' });
	}

	// 로그인한 사용자만 검색 가능 (API 키 남용 방지)
	const session = await getServerSession(req, res, authOptions);
	if (!session || !session.user) {
		return res.status(401).json({ message: 'Unauthorized' });
	}

	// 검색어 검증: 단일 문자열, 공백 제거 후 1~100자
	const { query } = req.query;
	if (typeof query !== 'string') {
		return res.status(400).json({ message: 'Invalid query' });
	}
	const trimmedQuery = query.trim();
	if (trimmedQuery.length < 1 || trimmedQuery.length > MAX_QUERY_LENGTH) {
		return res.status(400).json({ message: 'Invalid query' });
	}

	// 카카오 REST API 키는 서버 환경변수에서만 읽음
	const apiKey = process.env.KAKAO_REST_API_KEY;
	if (!apiKey) {
		console.error('Kakao book search is not configured');
		return res.status(500).json({ message: 'Internal Server Error' });
	}

	const result = await searchKakaoBooks({ query: trimmedQuery, apiKey });
	if (!result.ok) {
		// 업스트림 에러 본문은 노출/기록하지 않고 상태 코드만 기록
		console.error('Kakao book search failed with status', result.status);
		return res.status(502).json({ message: 'Book search failed' });
	}

	// 클라이언트는 기존과 같은 { items: [...] } 형식을 사용
	return res.status(200).json({ items: result.items });
}
