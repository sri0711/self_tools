const CELL_REFERENCE = /^([A-Za-z]+)([1-9]\d*)$/;

function columnIndex(name) {
	let index = 0;
	for (const character of name.toUpperCase()) {
		index = index * 26 + character.charCodeAt(0) - 64;
	}
	return index - 1;
}

function columnName(index) {
	let name = '';
	let value = index + 1;
	while (value > 0) {
		const remainder = (value - 1) % 26;
		name = String.fromCharCode(65 + remainder) + name;
		value = Math.floor((value - 1) / 26);
	}
	return name;
}

function parseReference(reference) {
	const match = reference.match(CELL_REFERENCE);
	if (!match) return null;
	return {
		row: Number(match[2]) - 1,
		col: columnIndex(match[1])
	};
}

function tokenize(expression) {
	const tokens = [];
	let position = 0;

	while (position < expression.length) {
		const rest = expression.slice(position);
		const whitespace = rest.match(/^\s+/);
		if (whitespace) {
			position += whitespace[0].length;
			continue;
		}

		const number = rest.match(/^(?:\d+\.?\d*|\.\d+)/);
		if (number) {
			tokens.push({ type: 'number', value: Number(number[0]) });
			position += number[0].length;
			continue;
		}

		const identifier = rest.match(/^([A-Za-z]+[0-9]*|[A-Za-z_][A-Za-z0-9_]*)/);
		if (identifier) {
			tokens.push({
				type: identifier[1].match(CELL_REFERENCE)
					? 'reference'
					: 'identifier',
				value: identifier[1]
			});
			position += identifier[1].length;
			continue;
		}

		const operator = rest.match(/^<=|^>=|^<>|^[+\-*/(),:<>=]/);
		if (operator) {
			tokens.push({ type: 'operator', value: operator[0] });
			position += operator[0].length;
			continue;
		}

		throw new Error(`Unexpected formula token: ${rest[0]}`);
	}

	return tokens;
}

function toNumber(value) {
	if (typeof value === 'number') return value;
	if (typeof value === 'string' && value.trim() !== '') {
		const number = Number(value);
		if (!Number.isNaN(number)) return number;
	}
	return null;
}

function flattenValue(value) {
	return Array.isArray(value) ? value.flat(Infinity) : [value];
}

function numericValues(values) {
	return flattenValue(values)
		.map(toNumber)
		.filter((value) => value !== null);
}

class FormulaParser {
	constructor(expression, context) {
		this.tokens = tokenize(expression);
		this.position = 0;
		this.context = context;
	}

	parse() {
		const result = this.parseComparison();
		if (this.position !== this.tokens.length) {
			throw new Error('Unexpected formula content');
		}
		return result;
	}

	parseComparison() {
		let value = this.parseExpression();
		while (['=', '<>', '<', '>', '<=', '>='].includes(this.peek()?.value)) {
			const operator = this.consume().value;
			const right = this.parseExpression();
			if (operator === '=') value = value === right;
			if (operator === '<>') value = value !== right;
			if (operator === '<') value = value < right;
			if (operator === '>') value = value > right;
			if (operator === '<=') value = value <= right;
			if (operator === '>=' ) value = value >= right;
		}
		return value;
	}

	parseExpression() {
		let value = this.parseTerm();
		while (['+', '-'].includes(this.peek()?.value)) {
			const operator = this.consume().value;
			const right = this.parseTerm();
			const leftNumber = toNumber(value);
			const rightNumber = toNumber(right);
			if (leftNumber === null || rightNumber === null) {
				throw new Error('Expected numeric values');
			}
			value =
				operator === '+'
					? leftNumber + rightNumber
					: leftNumber - rightNumber;
		}
		return value;
	}

	parseTerm() {
		let value = this.parseFactor();
		while (['*', '/'].includes(this.peek()?.value)) {
			const operator = this.consume().value;
			const right = this.parseFactor();
			const leftNumber = toNumber(value);
			const rightNumber = toNumber(right);
			if (leftNumber === null || rightNumber === null) {
				throw new Error('Expected numeric values');
			}
			if (operator === '/' && rightNumber === 0) {
				throw new Error('Division by zero');
			}
			value =
				operator === '*'
					? leftNumber * rightNumber
					: leftNumber / rightNumber;
		}
		return value;
	}

	parseFactor() {
		const token = this.peek();
		if (!token) throw new Error('Incomplete formula');

		if (token.type === 'number') {
			this.consume();
			return token.value;
		}

		if (token.type === 'reference') {
			const reference = parseReference(this.consume().value);
			if (this.peek()?.value === ':') {
				this.consume();
				const endToken = this.consume();
				const end = parseReference(endToken.value);
				if (!end) throw new Error('Invalid range');
				return this.context.getRange(reference, end);
			}
			return this.context.getCell(reference.row, reference.col);
		}

		if (token.type === 'identifier') {
			const name = this.consume().value.toUpperCase();
			if (this.peek()?.value !== '(') {
				throw new Error(`Unknown identifier: ${name}`);
			}
			this.consume();
			const args = [];
			if (this.peek()?.value !== ')') {
				while (true) {
					args.push(this.parseComparison());
					if (this.peek()?.value !== ',') break;
					this.consume();
				}
			}
			if (this.consume()?.value !== ')') {
				throw new Error('Missing closing parenthesis');
			}
			return this.context.callFunction(name, args);
		}

		if (token.value === '(') {
			this.consume();
			const value = this.parseComparison();
			if (this.consume()?.value !== ')') {
				throw new Error('Missing closing parenthesis');
			}
			return value;
		}

		throw new Error(`Unexpected formula token: ${token.value}`);
	}

	peek() {
		return this.tokens[this.position];
	}

	consume() {
		return this.tokens[this.position++];
	}
}

function createContext(sheets, sheetIndex, cache, visiting) {
	const getCell = (targetRow, targetCol) => {
		const key = `${sheetIndex}:${targetRow}:${targetCol}`;
		if (visiting.has(key)) return '#CYCLE!';
		if (cache.has(key)) return cache.get(key);

		const raw = sheets[sheetIndex]?.data?.[targetRow]?.[targetCol] ?? '';
		visiting.add(key);
		let value = raw;
		if (typeof raw === 'string' && raw.startsWith('=')) {
			try {
				value = new FormulaParser(raw.slice(1), createContext(
					sheets,
					sheetIndex,
					cache,
					visiting
				)).parse();
			} catch {
				value = '#ERROR!';
			}
		}
		visiting.delete(key);
		cache.set(key, value);
		return value;
	};

	const getRange = (start, end) => {
		const values = [];
		const startRow = Math.min(start.row, end.row);
		const endRow = Math.max(start.row, end.row);
		const startCol = Math.min(start.col, end.col);
		const endCol = Math.max(start.col, end.col);
		for (let targetRow = startRow; targetRow <= endRow; targetRow += 1) {
			for (
				let targetCol = startCol;
				targetCol <= endCol;
				targetCol += 1
			) {
				values.push(getCell(targetRow, targetCol));
			}
		}
		return values;
	};

	const callFunction = (name, args) => {
		const values = args.flat(Infinity);
		const numbers = numericValues(values);

		if (name === 'SUM') {
			return numbers.reduce((total, value) => total + value, 0);
		}
		if (name === 'AVERAGE' || name === 'AVG') {
			return numbers.length ? numbers.reduce((a, b) => a + b, 0) / numbers.length : 0;
		}
		if (name === 'MIN') {
			return numbers.length ? Math.min(...numbers) : 0;
		}
		if (name === 'MAX') {
			return numbers.length ? Math.max(...numbers) : 0;
		}
		if (name === 'COUNT') {
			return numbers.length;
		}
		if (name === 'ROUND') {
			const digits = args[1] ? Number(args[1]) : 0;
			return Number(Number(args[0]).toFixed(digits));
		}
		throw new Error(`Unknown function: ${name}`);
	};

	return { getCell, getRange, callFunction };
}

export function evaluateCell(sheets, sheetIndex, row, col) {
	const raw = sheets[sheetIndex]?.data?.[row]?.[col] ?? '';
	if (typeof raw !== 'string' || !raw.startsWith('=')) {
		return raw;
	}

	try {
		const cache = new Map();
		const visiting = new Set();
		const context = createContext(
			sheets,
			sheetIndex,
			cache,
			visiting
		);
		return new FormulaParser(raw.slice(1), context).parse();
	} catch {
		return '#ERROR!';
	}
}

export function getColumnName(index) {
	return columnName(index);
}
