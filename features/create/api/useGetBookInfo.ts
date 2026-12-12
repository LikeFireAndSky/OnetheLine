import { useQuery } from '@tanstack/react-query';
import axios from 'axios';

// 책 검색은 서버 API(/api/books/search, 카카오 책 검색)를 통해서만 호출 (API 키는 서버에만 존재)
const getBookInfo = async (bookTitle: string) => {
	const response = await axios.get('/api/books/search', {
		params: {
			query: bookTitle,
		},
	});
	return response.data;
};

export const useGetBookInfo = (bookTitle: string) => {
	const query = useQuery({
		queryKey: ['getBookInfo', bookTitle],
		queryFn: () => getBookInfo(bookTitle),

		// 검색 버튼이나 Enter로 검색어를 확정했을 때만 조회
		enabled: bookTitle.trim().length > 0,
		staleTime: 1000 * 60 * 5,
		retry: 1,
	});
	return query;
};
