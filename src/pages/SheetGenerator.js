import React, { useEffect, useState } from 'react';
import { Button, Modal, Form, Dropdown } from 'react-bootstrap';
import { useDispatch } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { generateExcel } from '../Tools/excelGenerator';
import { evaluateCell, getColumnName } from '../Tools/formulaEngine';
import { jsonToSheetRows, sheetRowsToObjects } from '../Tools/sheetData';
import { setJsonData } from '../redux/JsonHandler';
import { setDashboardData } from '../redux/dashBoardHandler';
import { setCurrentScreen } from '../redux/userSettings';
import '../Styles/SheetGenerator.css';

const INITIAL_ROWS = 20;
const INITIAL_COLUMNS = 10;

const mockData = {
	sheets: [
		{
			sheetName: 'Sheet1',
			columns: [
				{ id: 'name', displayName: 'Name' },
				{ id: 'age', displayName: 'Age' },
				{ id: 'city', displayName: 'City' },
				{ id: 'dateOfBirth', displayName: 'Date of Birth' }
			],
			data: [
				{
					name: 'Alice',
					age: 30,
					city: 'New York',
					dateOfBirth: '1993-01-15'
				},
				{
					name: 'Bob',
					age: 25,
					city: 'Los Angeles',
					dateOfBirth: '1998-05-22'
				},
				{
					name: 'Charlie',
					age: 35,
					city: 'Chicago',
					dateOfBirth: '1988-09-10'
				}
			]
		}
	]
};

function createEmptySheet() {
	return Array.from({ length: INITIAL_ROWS }, () =>
		Array(INITIAL_COLUMNS).fill('')
	);
}

function createInitialSheets() {
	return mockData.sheets.map((sheet) => {
		const data = createEmptySheet();
		sheet.columns.forEach((column, columnIndex) => {
			data[0][columnIndex] = column.displayName;
		});
		sheet.data.forEach((row, rowIndex) => {
			sheet.columns.forEach((column, columnIndex) => {
				data[rowIndex + 1][columnIndex] = row[column.id] ?? '';
			});
		});
		return { sheetName: sheet.sheetName, data };
	});
}

function createSheetFromInput(value, name = 'Imported Data') {
	const rows = jsonToSheetRows(value);
	const columnCount = Math.max(
		INITIAL_COLUMNS,
		...rows.map((row) => row.length)
	);
	const rowCount = Math.max(INITIAL_ROWS, rows.length);
	const data = Array.from({ length: rowCount }, (_, rowIndex) =>
		Array.from(
			{ length: columnCount },
			(_, colIndex) => rows[rowIndex]?.[colIndex] ?? ''
		)
	);
	return { sheetName: name, data };
}

function SheetGenerator({ onMenuClick }) {
	const location = useLocation();
	const navigate = useNavigate();
	const dispatch = useDispatch();
	const [alertMsg, setAlertMsg] = useState('');
	const [exportFormat, setExportFormat] = useState('xlsx');
	const [previewHtml, setPreviewHtml] = useState('');
	const [showPreview, setShowPreview] = useState(false);
	const [sheets, setSheets] = useState(createInitialSheets);
	const [activeSheet, setActiveSheet] = useState(0);
	const [renamingSheetIndex, setRenamingSheetIndex] = useState(null);
	const [renameDraft, setRenameDraft] = useState('');
	const [selectedCell, setSelectedCell] = useState({ row: 0, col: 0 });
	const [selectionRange, setSelectionRange] = useState({
		start: { row: 0, col: 0 },
		end: { row: 0, col: 0 }
	});
	const [isSelecting, setIsSelecting] = useState(false);
	const [editingCell, setEditingCell] = useState(null);
	const [formulaDraft, setFormulaDraft] = useState('');

	useEffect(() => {
		if (
			!location.state ||
			!Object.prototype.hasOwnProperty.call(location.state, 'sheetInput')
		) {
			return;
		}

		setSheets([
			createSheetFromInput(
				location.state.sheetInput,
				location.state.sheetName || 'Imported Data'
			)
		]);
		setActiveSheet(0);
		setSelectedCell({ row: 0, col: 0 });
		setSelectionRange({
			start: { row: 0, col: 0 },
			end: { row: 0, col: 0 }
		});
	}, [location.key, location.state]);

	const isSingleSheet = sheets.length === 1;
	const availableFormats = isSingleSheet
		? [
				'xlsx',
				'xls',
				'xlsb',
				'xlsm',
				'csv',
				'txt',
				'html',
				'ods',
				'fods',
				'pdf'
			]
		: ['xlsx', 'xls', 'xlsb', 'xlsm', 'ods', 'fods', 'pdf'];

	useEffect(() => {
		const raw =
			sheets[activeSheet]?.data?.[selectedCell.row]?.[selectedCell.col] ??
			'';
		setFormulaDraft(String(raw));
	}, [activeSheet, selectedCell, sheets]);

	useEffect(() => {
		const stopSelecting = () => setIsSelecting(false);
		window.addEventListener('mouseup', stopSelecting);
		return () => window.removeEventListener('mouseup', stopSelecting);
	}, []);

	const getSelectionBounds = () => ({
		minRow: Math.min(selectionRange.start.row, selectionRange.end.row),
		maxRow: Math.max(selectionRange.start.row, selectionRange.end.row),
		minCol: Math.min(selectionRange.start.col, selectionRange.end.col),
		maxCol: Math.max(selectionRange.start.col, selectionRange.end.col)
	});

	const getSelectedValues = () => {
		const bounds = getSelectionBounds();
		const values = [];
		for (let row = bounds.minRow; row <= bounds.maxRow; row += 1) {
			const rowValues = [];
			for (let col = bounds.minCol; col <= bounds.maxCol; col += 1) {
				rowValues.push(sheets[activeSheet]?.data?.[row]?.[col] ?? '');
			}
			values.push(rowValues);
		}
		return values;
	};

	const clearSelection = () => {
		const bounds = getSelectionBounds();
		setSheets((currentSheets) =>
			currentSheets.map((sheet, sheetIndex) =>
				sheetIndex === activeSheet
					? {
							...sheet,
							data: sheet.data.map((row, rowIndex) =>
								rowIndex >= bounds.minRow &&
								rowIndex <= bounds.maxRow
									? row.map((cell, colIndex) =>
											colIndex >= bounds.minCol &&
											colIndex <= bounds.maxCol
												? ''
												: cell
										)
									: row
							)
						}
					: sheet
			)
		);
		setEditingCell(null);
	};

	const pasteText = (text) => {
		const rows = text.replace(/\r/g, '').split('\n');
		if (rows.at(-1) === '') rows.pop();
		if (!rows.length) return;

		const pastedRows = rows.map((row) => row.split('\t'));
		setSheets((currentSheets) =>
			currentSheets.map((sheet, sheetIndex) =>
				sheetIndex === activeSheet
					? {
							...sheet,
							data: sheet.data.map((row, rowIndex) => {
								const pastedRow =
									pastedRows[rowIndex - selectedCell.row];
								if (!pastedRow) return row;
								return row.map((cell, colIndex) => {
									const pastedValue =
										pastedRow[colIndex - selectedCell.col];
									return pastedValue === undefined
										? cell
										: pastedValue;
								});
							})
						}
					: sheet
			)
		);
	};

	useEffect(() => {
		const isEditingText = (target) =>
			target instanceof HTMLInputElement;

		const handleCopy = (event) => {
			if (
				event.target instanceof Element &&
				event.target.closest('.sheet-formula-bar')
			) {
				return;
			}
			if (isEditingText(event.target)) return;
			event.preventDefault();
			event.clipboardData?.setData(
				'text/plain',
				getSelectedValues()
					.map((row) => row.join('\t'))
					.join('\n')
			);
		};

		const handleCut = (event) => {
			if (
				event.target instanceof Element &&
				event.target.closest('.sheet-formula-bar')
			) {
				return;
			}
			if (isEditingText(event.target)) return;
			event.preventDefault();
			event.clipboardData?.setData(
				'text/plain',
				getSelectedValues()
					.map((row) => row.join('\t'))
					.join('\n')
			);
			clearSelection();
		};

		const handlePaste = (event) => {
			if (
				event.target instanceof Element &&
				event.target.closest('.sheet-formula-bar')
			) {
				return;
			}
			if (isEditingText(event.target)) return;
			const text = event.clipboardData?.getData('text/plain');
			if (text === undefined) return;
			event.preventDefault();
			pasteText(text);
		};

		const handleKeyDown = (event) => {
			if (
				event.target instanceof Element &&
				event.target.closest('.sheet-formula-bar')
			) {
				return;
			}
			if (
				event.target instanceof Element &&
				event.target.closest('.sheet-tabs')
			) {
				return;
			}
			if (isEditingText(event.target)) return;

			if (
				(event.ctrlKey || event.metaKey) &&
				event.key.toLowerCase() === 'a'
			) {
				event.preventDefault();
				setSelectionRange({
					start: { row: 0, col: 0 },
					end: {
						row: activeData.length - 1,
						col: activeColumnCount - 1
					}
				});
				setSelectedCell({ row: 0, col: 0 });
				return;
			}

			const arrowOffsets = {
				ArrowUp: [-1, 0],
				ArrowDown: [1, 0],
				ArrowLeft: [0, -1],
				ArrowRight: [0, 1]
			};
			const offset = arrowOffsets[event.key];
			if (offset) {
				event.preventDefault();
				const anchor = event.shiftKey
					? selectionRange.end
					: selectedCell;
				const nextRow = Math.max(
					0,
					Math.min(activeData.length - 1, anchor.row + offset[0])
				);
				const nextCol = Math.max(
					0,
					Math.min(activeColumnCount - 1, anchor.col + offset[1])
				);
				if (event.shiftKey) {
					setSelectionRange((currentRange) => ({
						...currentRange,
						end: { row: nextRow, col: nextCol }
					}));
				} else {
					setSelectedCell({ row: nextRow, col: nextCol });
					setSelectionRange({
						start: { row: nextRow, col: nextCol },
						end: { row: nextRow, col: nextCol }
					});
				}
				setEditingCell(null);
				return;
			}

			if (event.key === 'Delete' || event.key === 'Backspace') {
				event.preventDefault();
				clearSelection();
			}
		};

		window.addEventListener('copy', handleCopy);
		window.addEventListener('cut', handleCut);
		window.addEventListener('paste', handlePaste);
		window.addEventListener('keydown', handleKeyDown);
		return () => {
			window.removeEventListener('copy', handleCopy);
			window.removeEventListener('cut', handleCut);
			window.removeEventListener('paste', handlePaste);
			window.removeEventListener('keydown', handleKeyDown);
		};
	});

	const selectCell = (row, col, extendSelection = false) => {
		if (extendSelection) {
			setSelectionRange((currentRange) => ({
				...currentRange,
				end: { row, col }
			}));
		} else {
			setSelectedCell({ row, col });
			setSelectionRange({
				start: { row, col },
				end: { row, col }
			});
		}
	};

	const isInSelection = (row, col) => {
		const bounds = getSelectionBounds();
		return (
			row >= bounds.minRow &&
			row <= bounds.maxRow &&
			col >= bounds.minCol &&
			col <= bounds.maxCol
		);
	};

	const updateCell = (row, col, value) => {
		setSheets((currentSheets) =>
			currentSheets.map((sheet, sheetIndex) =>
				sheetIndex === activeSheet
					? {
							...sheet,
							data: sheet.data.map((sheetRow, rowIndex) =>
								rowIndex === row
									? sheetRow.map((cell, colIndex) =>
											colIndex === col ? value : cell
										)
									: sheetRow
							)
						}
					: sheet
			)
		);
	};

	const handleFormulaChange = (value) => {
		setFormulaDraft(value);
		updateCell(selectedCell.row, selectedCell.col, value);
	};

	const handleAddSheet = () => {
		const existingNames = new Set(
			sheets.map((sheet) => sheet.sheetName.toLowerCase())
		);
		let nextSheetNumber = 1;
		while (existingNames.has(`sheet${nextSheetNumber}`)) {
			nextSheetNumber += 1;
		}
		setSheets((currentSheets) => [
			...currentSheets,
			{
				sheetName: `Sheet${nextSheetNumber}`,
				data: createEmptySheet()
			}
		]);
		setActiveSheet(sheets.length);
		setSelectedCell({ row: 0, col: 0 });
		setSelectionRange({
			start: { row: 0, col: 0 },
			end: { row: 0, col: 0 }
		});
	};

	const handleDeleteSheet = (sheetIndex) => {
		if (sheets.length === 1) {
			setAlertMsg('A workbook must contain at least one sheet.');
			return;
		}

		setEditingCell(null);
		const nextSheets = sheets.filter(
			(_, currentIndex) => currentIndex !== sheetIndex
		);
		setSheets(nextSheets);
		setActiveSheet((currentActiveSheet) => {
			if (currentActiveSheet === sheetIndex) {
				return Math.min(sheetIndex, nextSheets.length - 1);
			}
			return currentActiveSheet > sheetIndex
				? currentActiveSheet - 1
				: currentActiveSheet;
		});
		setRenamingSheetIndex(null);
		setSelectedCell({ row: 0, col: 0 });
		setSelectionRange({
			start: { row: 0, col: 0 },
			end: { row: 0, col: 0 }
		});
	};

	const handleRenameSheet = (sheetIndex) => {
		const name = renameDraft.trim();
		const invalidCharacters = '\\/:*?[]';
		const hasInvalidCharacters = [...invalidCharacters].some((character) =>
			name.includes(character)
		);
		const isDuplicate = sheets.some(
			(sheet, index) =>
				index !== sheetIndex &&
				sheet.sheetName.toLowerCase() === name.toLowerCase()
		);

		if (!name || name.length > 31 || hasInvalidCharacters || isDuplicate) {
			setAlertMsg(
				'Sheet names must be unique, 1-31 characters, and cannot contain: \\ / ? * : [ ]'
			);
			setRenamingSheetIndex(null);
			return;
		}

		setSheets((currentSheets) =>
			currentSheets.map((sheet, index) =>
				index === sheetIndex ? { ...sheet, sheetName: name } : sheet
			)
		);
		setRenamingSheetIndex(null);
	};

	const handleSendTo = (destination) => {
		const activeSheetData = sheets[activeSheet]?.data ?? [];
		const records = sheetRowsToObjects(
			activeSheetData.map((row, rowIndex) =>
				row.map((_, colIndex) =>
					evaluateCell(sheets, activeSheet, rowIndex, colIndex)
				)
			)
		);
		if (records.length === 0) {
			setAlertMsg(
				'Add a header row and at least one data row before sending this sheet.'
			);
			return;
		}

		if (destination === 'viewer') {
			dispatch(setJsonData(records));
			dispatch(setCurrentScreen('/viewer'));
			navigate('/viewer');
			return;
		}
		if (destination === 'dashboard') {
			dispatch(setDashboardData(records));
			dispatch(setCurrentScreen('/dashboard'));
			navigate('/dashboard');
			return;
		}
		if (destination === 'analyser') {
			dispatch(setCurrentScreen('/json-analyser'));
			navigate('/json-analyser', {
				state: { jsonInput: JSON.stringify(records, null, 2) }
			});
			return;
		}
		if (destination === 'validator') {
			dispatch(setCurrentScreen('/json-validator'));
			navigate('/json-validator', {
				state: { jsonInput: JSON.stringify(records, null, 2) }
			});
		}
	};

	const buildExportData = () =>
		sheets.map((sheet, sheetIndex) => ({
			sheetName: sheet.sheetName,
			data: sheet.data,
			formulaValues: sheet.data.map((row, rowIndex) =>
				row.map((_, colIndex) =>
					evaluateCell(sheets, sheetIndex, rowIndex, colIndex)
				)
			)
		}));

	const handleGenerate = () => {
		try {
			let formatToUse = exportFormat;
			if (!availableFormats.includes(formatToUse)) {
				formatToUse = 'xlsx';
				setExportFormat('xlsx');
			}
			generateExcel(
				{ sheets: buildExportData() },
				'GeneratedSheet',
				formatToUse
			);
		} catch (error) {
			setAlertMsg(error.message);
		}
	};

	const handlePreview = () => {
		try {
			let formatToUse = exportFormat;
			if (!availableFormats.includes(formatToUse)) {
				formatToUse = 'xlsx';
				setExportFormat('xlsx');
			}
			const htmlStr = generateExcel(
				{ sheets: buildExportData() },
				'PreviewSheet',
				formatToUse,
				true
			);
			setPreviewHtml(htmlStr);
			setShowPreview(true);
		} catch (error) {
			setAlertMsg(error.message);
		}
	};

	const activeData = sheets[activeSheet]?.data ?? [];
	const activeColumnCount = Math.max(
		INITIAL_COLUMNS,
		...activeData.map((row) => row.length)
	);
	const rangeStartName = `${getColumnName(selectionRange.start.col)}${selectionRange.start.row + 1}`;
	const rangeEndName = `${getColumnName(selectionRange.end.col)}${selectionRange.end.row + 1}`;
	const cellName =
		rangeStartName === rangeEndName
			? rangeStartName
			: `${rangeStartName}:${rangeEndName}`;

	return (
		<div className="p-4 tool-page-bg theme-lime d-flex flex-column min-vh-100">
			<div className="sheet-toolbar glass-panel py-2 px-3 mb-3 d-flex flex-wrap align-items-center justify-content-between border-0 flex-shrink-0 gap-2">
				<div className="d-flex align-items-center">
					<span className="font-monospace text-secondary small">
						OUTPUT_STREAM // SHEET_GENERATOR
					</span>
				</div>
				<div className="d-flex align-items-center gap-2 flex-wrap">
					<div
						className="response-badge"
						style={{ padding: '0.25rem 0.75rem' }}
					>
						<label>FORMAT</label>
						<Form.Select
							size="sm"
							value={exportFormat}
							onChange={(e) => setExportFormat(e.target.value)}
							className="bg-transparent border-0 text-light fw-bold font-monospace text-uppercase"
							style={{
								outline: 'none',
								boxShadow: 'none',
								cursor: 'pointer'
							}}
						>
							{availableFormats.map((fmt) => (
								<option
									key={fmt}
									value={fmt}
									style={{ background: '#0f172a' }}
								>
									{fmt.toUpperCase()}
								</option>
							))}
						</Form.Select>
					</div>
					<Button
						variant="none"
						size="sm"
						className="hud-btn-secondary fw-bold text-nowrap"
						onClick={handleAddSheet}
					>
						[ + NEW SHEET ]
					</Button>
					<Button
						variant="none"
						size="sm"
						className="hud-btn-primary fw-bold text-nowrap"
						onClick={handlePreview}
					>
						[ PREVIEW ]
					</Button>
					<Button
						variant="none"
						size="sm"
						className="hud-btn-primary fw-bold text-nowrap"
						onClick={handleGenerate}
					>
						[ GENERATE ]
					</Button>
					<Dropdown>
						<Dropdown.Toggle
							variant="none"
							size="sm"
							className="hud-btn-secondary fw-bold text-nowrap"
						>
							[ SEND TO ]
						</Dropdown.Toggle>
						<Dropdown.Menu className="sheet-send-menu">
							<Dropdown.Item
								onClick={() => handleSendTo('viewer')}
							>
								JSON Editor
							</Dropdown.Item>
							<Dropdown.Item
								onClick={() => handleSendTo('dashboard')}
							>
								Data Dashboard
							</Dropdown.Item>
							<Dropdown.Item
								onClick={() => handleSendTo('analyser')}
							>
								JSON Analyser
							</Dropdown.Item>
							<Dropdown.Item
								onClick={() => handleSendTo('validator')}
							>
								JSON Validator
							</Dropdown.Item>
						</Dropdown.Menu>
					</Dropdown>
					<Button
						variant="none"
						size="sm"
						className="hud-btn-secondary fw-bold text-nowrap"
						onClick={onMenuClick}
					>
						[ ☰ MENU ]
					</Button>
				</div>
			</div>

			<div className="sheet-workbook glass-panel flex-grow-1 d-flex flex-column border-0 overflow-hidden">
				<div className="sheet-formula-bar d-flex align-items-center">
					<span className="sheet-cell-name font-monospace">
						{cellName}
					</span>
					<span className="sheet-formula-symbol">fx</span>
					<Form.Control
						value={formulaDraft}
						onChange={(e) => handleFormulaChange(e.target.value)}
						className="sheet-formula-input"
						aria-label="Formula bar"
					/>
				</div>

				<div className="sheet-grid-container flex-grow-1">
					<table className="sheet-grid">
						<thead>
							<tr>
								<th className="sheet-corner" />
								{Array.from(
									{ length: activeColumnCount },
									(_, colIndex) => (
										<th key={colIndex}>
											{getColumnName(colIndex)}
										</th>
									)
								)}
							</tr>
						</thead>
						<tbody>
							{activeData.map((row, rowIndex) => (
								<tr key={rowIndex}>
									<th className="sheet-row-header">
										{rowIndex + 1}
									</th>
									{row.map((rawValue, colIndex) => {
										const isSelected = isInSelection(
											rowIndex,
											colIndex
										);
										const isEditing =
											editingCell?.row === rowIndex &&
											editingCell?.col === colIndex;
										const displayValue = evaluateCell(
											sheets,
											activeSheet,
											rowIndex,
											colIndex
										);

										return (
											<td
												key={colIndex}
												className={
													isSelected
														? 'sheet-cell selected'
														: 'sheet-cell'
												}
												onMouseDown={(event) => {
													event.preventDefault();
													setIsSelecting(true);
													selectCell(
														rowIndex,
														colIndex,
														event.shiftKey
													);
												}}
												onMouseEnter={() => {
													if (isSelecting) {
														selectCell(
															rowIndex,
															colIndex,
															true
														);
													}
												}}
											>
												<input
													value={
														isEditing
															? String(
																	rawValue ??
																		''
																)
															: String(
																	displayValue ??
																		''
																)
													}
													onFocus={() => {
														setEditingCell({
															row: rowIndex,
															col: colIndex
														});
														selectCell(
															rowIndex,
															colIndex
														);
													}}
													onBlur={() =>
														setEditingCell(null)
													}
													onChange={(e) =>
														updateCell(
															rowIndex,
															colIndex,
															e.target.value
														)
													}
													onDoubleClick={(event) => {
														setEditingCell({
															row: rowIndex,
															col: colIndex
														});
														event.currentTarget.focus();
													}}
													aria-label={`Cell ${getColumnName(colIndex)}${rowIndex + 1}`}
												/>
											</td>
										);
									})}
								</tr>
							))}
						</tbody>
					</table>
				</div>

				<div className="sheet-tabs d-flex align-items-end">
					<Button
						variant="none"
						size="sm"
						className="sheet-add-tab"
						onClick={handleAddSheet}
					>
						+
					</Button>
					{sheets.map((sheet, sheetIndex) => (
						<div
							key={`${sheet.sheetName}-${sheetIndex}`}
							className={
								activeSheet === sheetIndex
									? 'sheet-tab-item active'
									: 'sheet-tab-item'
							}
						>
							{renamingSheetIndex === sheetIndex ? (
								<input
									className="sheet-tab-rename"
									value={renameDraft}
									autoFocus
									onChange={(event) =>
										setRenameDraft(event.target.value)
									}
									onBlur={() => handleRenameSheet(sheetIndex)}
									onKeyDown={(event) => {
										if (event.key === 'Enter') {
											event.preventDefault();
											event.currentTarget.blur();
										}
									}}
									aria-label={`Rename ${sheet.sheetName}`}
								/>
							) : (
								<button
									type="button"
									className="sheet-tab"
									onClick={() => {
										setActiveSheet(sheetIndex);
										setSelectedCell({ row: 0, col: 0 });
										setSelectionRange({
											start: { row: 0, col: 0 },
											end: { row: 0, col: 0 }
										});
									}}
									onDoubleClick={() => {
										setActiveSheet(sheetIndex);
										setRenameDraft(sheet.sheetName);
										setRenamingSheetIndex(sheetIndex);
									}}
									title="Double-click to rename"
								>
									{sheet.sheetName}
								</button>
							)}
							<Button
								variant="none"
								size="sm"
								className="sheet-rename-tab"
								onClick={() => {
									setActiveSheet(sheetIndex);
									setRenameDraft(sheet.sheetName);
									setRenamingSheetIndex(sheetIndex);
								}}
								title={`Rename ${sheet.sheetName}`}
								aria-label={`Rename ${sheet.sheetName}`}
							>
								✎
							</Button>
							<Button
								variant="none"
								size="sm"
								type="button"
								className="sheet-delete-tab"
								disabled={sheets.length === 1}
								onClick={(event) => {
									event.preventDefault();
									event.stopPropagation();
									handleDeleteSheet(sheetIndex);
								}}
								title={
									sheets.length === 1
										? 'A workbook must contain at least one sheet'
										: `Delete ${sheet.sheetName}`
								}
								aria-label={`Delete ${sheet.sheetName}`}
							>
								&times;
							</Button>
						</div>
					))}
				</div>
			</div>

			<div className="sheet-formula-help font-monospace text-secondary small mt-2">
				Formula examples: =SUM(A1:A3), =AVERAGE(A1:A3), =A1+B1
			</div>

			<style>
				{`
					.preview-table-container table {
						width: 100%;
						border-collapse: collapse;
						margin-bottom: 1rem;
						font-family: 'Courier New', Courier, monospace;
						color: #f8fafc;
						font-size: 0.85rem;
					}
					.preview-table-container th, .preview-table-container td {
						border: 1px solid rgba(255, 255, 255, 0.1);
						padding: 8px 12px;
						text-align: left;
					}
					.preview-table-container th {
						background: rgba(99, 184, 20, 0.1);
						color: #63b814;
						font-weight: bold;
						text-transform: uppercase;
					}
					.preview-table-container tr:nth-child(even) {
						background: rgba(255, 255, 255, 0.02);
					}
				`}
			</style>

			<Modal
				show={showPreview}
				onHide={() => setShowPreview(false)}
				size="xl"
				centered
				contentClassName="bg-transparent border-0 theme-lime"
			>
				<div
					className="glass-panel system-alert-panel theme-lime-alert theme-lime d-flex flex-column"
					style={{ maxHeight: '85vh' }}
				>
					<div className="p-3 d-flex justify-content-between align-items-center system-alert-header">
						<span className="font-monospace small fw-bold alert-text">
							SYSTEM_ALERT // DATA_PREVIEW
						</span>
						<Button
							variant="none"
							className="p-0 m-0 fs-5 lh-1 alert-text border-0"
							onClick={() => setShowPreview(false)}
						>
							&times;
						</Button>
					</div>
					<div
						className="p-4 text-light overflow-auto preview-table-container flex-grow-1"
						dangerouslySetInnerHTML={{ __html: previewHtml }}
					/>
				</div>
			</Modal>

			<Modal
				show={!!alertMsg}
				onHide={() => setAlertMsg('')}
				centered
				contentClassName="bg-transparent border-0 theme-lime"
			>
				<div className="glass-panel system-alert-panel theme-lime-alert theme-lime">
					<div className="p-3 d-flex justify-content-between align-items-center system-alert-header">
						<span className="font-monospace small fw-bold alert-text">
							SYSTEM_ALERT // NOTICE
						</span>
						<Button
							variant="none"
							className="p-0 m-0 fs-5 lh-1 alert-text border-0"
							onClick={() => setAlertMsg('')}
						>
							&times;
						</Button>
					</div>
					<div className="p-4 text-light font-monospace fs-6">
						{alertMsg}
					</div>
					<div className="p-3 text-end system-alert-footer">
						<Button
							variant="none"
							size="sm"
							className="hud-btn-secondary fw-bold"
							onClick={() => setAlertMsg('')}
						>
							[ ACKNOWLEDGE ]
						</Button>
					</div>
				</div>
			</Modal>
		</div>
	);
}

export default SheetGenerator;
