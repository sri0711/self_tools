import { getColumnName } from './formulaEngine';

const normalizeCell = (value) => {
	if (value == null) return '';
	if (typeof value === 'object') return JSON.stringify(value);
	return value;
};

export function jsonToSheetRows(value) {
	if (Array.isArray(value)) {
		if (value.every((row) => Array.isArray(row))) {
			return value.map((row) => row.map(normalizeCell));
		}

		if (
			value.every(
				(row) =>
					row && typeof row === 'object' && !Array.isArray(row)
			)
		) {
			const columns = [...new Set(value.flatMap((row) => Object.keys(row)))];
			return [
				columns,
				...value.map((row) =>
					columns.map((column) => normalizeCell(row[column]))
				)
			];
		}

		return [['Value'], ...value.map((item) => [normalizeCell(item)])];
	}

	if (value && typeof value === 'object') {
		return [
			['Property', 'Value'],
			...Object.entries(value).map(([key, entry]) => [
				key,
				normalizeCell(entry)
			])
		];
	}

	return [['Value'], [normalizeCell(value)]];
}

export function sheetRowsToObjects(rows) {
	const headers = rows[0] ?? [];
	const normalizedHeaders = headers.map((header, index) => {
		const name = String(header).trim();
		return name || getColumnName(index);
	});

	return rows
		.slice(1)
		.filter((row) => row.some((cell) => String(cell ?? '').trim() !== ''))
		.map((row) =>
			Object.fromEntries(
				normalizedHeaders.map((header, index) => [
					header,
					row[index] ?? ''
				])
			)
		);
}
