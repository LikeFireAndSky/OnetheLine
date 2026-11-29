import { resolveBookId } from '../lib/resolveBookId';

describe('resolveBookId', () => {
	const existing = [
		// 예전 네이버 형식 (10자리 13자리)
		{ BookId: '8937460440 9788937460449', Category: 'literature-arts' },
		// 13자리만 저장된 책
		{ BookId: '9788996991342', Category: 'selfHelp-psychology' },
		// 10자리만 저장된 책
		{ BookId: '898371154X', Category: 'science-technology' },
	];

	it('같은 ISBN의 책이 서재에 있으면 기존 BookId를 그대로 쓴다', () => {
		expect(resolveBookId('8937460440 9788937460449', existing)).toEqual({
			bookId: '8937460440 9788937460449',
			existingBook: existing[0],
		});
		// 카카오는 10/13자리를 모두 주고, 기존에는 13자리만 있는 경우
		expect(resolveBookId('8996991341 9788996991342', existing).bookId).toBe(
			'9788996991342',
		);
		// 기존에는 10자리만 있는 경우
		expect(resolveBookId('898371154x 9788983711540', existing).bookId).toBe(
			'898371154X',
		);
	});

	it('새 책이면 ISBN13으로 정리한다', () => {
		expect(resolveBookId('1234567890 9781234567897', existing)).toEqual({
			bookId: '9781234567897',
		});
		expect(resolveBookId('123456789X', [])).toEqual({ bookId: '123456789X' });
	});

	it('ISBN이 아니면 원래 값을 그대로 쓴다', () => {
		expect(resolveBookId(' DUMMYISBN ', existing)).toEqual({
			bookId: 'DUMMYISBN',
		});
	});
});
