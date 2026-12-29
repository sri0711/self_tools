import * as XLSX from 'xlsx';

export function generateExcel(
	data,
	fileName,
	format = 'xlsx',
	isPreview = false
) {
	if (data?.sheets?.length > 0) {
		const workBook = XLSX.utils.book_new();
		data?.sheets.forEach((sheet) => {
			let exportData = sheet.data;

			// If columns are defined, strictly map the data to prevent extra/internal
			// properties from appearing as unwanted columns at the end of the sheet.
			if (sheet.columns && sheet.columns.length > 0) {
				exportData = sheet.data.map((row) => {
					const newRow = {};
					sheet.columns.forEach((col) => {
						const key = col.id || col;
						const headerName = col.displayName || key;
						newRow[headerName] = row[key] ?? '';
					});
					return newRow;
				});
			}

			const isMatrix = Array.isArray(sheet.data?.[0]);
			const worksheet = isMatrix
				? XLSX.utils.aoa_to_sheet(exportData)
				: XLSX.utils.json_to_sheet(exportData);

			if (isMatrix && sheet.formulaValues) {
				sheet.data.forEach((row, rowIndex) => {
					row.forEach((value, colIndex) => {
						if (
							typeof value === 'string' &&
							value.startsWith('=')
						) {
							const cellRef = XLSX.utils.encode_cell({
								r: rowIndex,
								c: colIndex
							});
							const formulaValue =
								sheet.formulaValues[rowIndex]?.[colIndex] ?? 0;
							worksheet[cellRef] = {
								...worksheet[cellRef],
								t:
									typeof formulaValue === 'number'
										? 'n'
										: 's',
								v: formulaValue,
								f: value.slice(1)
							};
						}
					});
				});
			}
			XLSX.utils.book_append_sheet(
				workBook,
				worksheet,
				sheet.sheetName || 'Sheet'
			);
		});

		if (format === 'pdf' || isPreview) {
			let htmlStr = '';
			workBook.SheetNames.forEach((name) => {
				htmlStr += `<h3 style="color: var(--theme-color); margin-bottom: 8px; margin-top: ${htmlStr ? '24px' : '0'};">${name}</h3>`;
				htmlStr += XLSX.utils.sheet_to_html(workBook.Sheets[name]);
			});

			if (isPreview) {
				return htmlStr;
			}

			const printWindow = window.open('', '_blank');
			if (!printWindow) {
				throw new Error(
					'Popup blocked! Please allow popups to generate PDFs.'
				);
			}
			printWindow.document.write(`
				<html>
				<head>
					<title>${fileName}</title>
					<style>
						body { font-family: sans-serif; padding: 20px; color: #0f172a; }
						table { border-collapse: collapse; width: 100%; margin-bottom: 2rem; font-size: 12px; }
						th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
						th { background-color: #f1f5f9; font-weight: bold; }
					</style>
				</head>
				<body onload="window.print(); window.close();">
					${htmlStr}
				</body>
				</html>
			`);
			printWindow.document.close();
		} else {
			const fullFileName = `${fileName}.${format}`;
			XLSX.writeFile(workBook, fullFileName, { bookType: format });
		}

		console.log(`${format.toUpperCase()} file generated successfully!`);
		return true;
	} else {
		throw new Error('No sheets to generate Excel file.');
	}
}
