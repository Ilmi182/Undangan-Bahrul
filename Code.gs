const SPREADSHEET_ID = 'PASTE_SPREADSHEET_ID_HERE';
const SHEET_NAME = 'RSVP';

function doPost(e) {
    const parameters = e && e.parameter ? e.parameter : {};
    const requestId = String(parameters.requestId || '');

    try {
        const name = String(parameters.guestName || '').trim();
        const attendance = String(parameters.attendance || '');
        const attendees = attendance === 'Hadir' ? Number(parameters.attendees) : 0;

        if (SPREADSHEET_ID === 'PASTE_SPREADSHEET_ID_HERE') {
            throw new Error('Spreadsheet ID belum dikonfigurasi.');
        }
        if (!/^[\w-]{1,80}$/.test(requestId)) {
            throw new Error('ID permintaan tidak valid.');
        }
        if (!name || name.length > 80) {
            throw new Error('Nama wajib diisi dan maksimal 80 karakter.');
        }
        if (attendance !== 'Hadir' && attendance !== 'Tidak hadir') {
            throw new Error('Status kehadiran tidak valid.');
        }
        if (attendance === 'Hadir' && (!Number.isInteger(attendees) || attendees < 1 || attendees > 10)) {
            throw new Error('Jumlah tamu harus antara 1 dan 10.');
        }

        const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
        let sheet = spreadsheet.getSheetByName(SHEET_NAME);
        if (!sheet) {
            sheet = spreadsheet.insertSheet(SHEET_NAME);
        }
        if (sheet.getLastRow() === 0) {
            sheet.appendRow(['Waktu konfirmasi', 'Nama', 'Status kehadiran', 'Jumlah tamu']);
        }
        sheet.appendRow([new Date(), asPlainText(name), attendance, attendees]);

        return createResponse({ type: 'wedding-rsvp-result', ok: true, requestId: requestId });
    } catch (error) {
        console.error(error);
        return createResponse({
            type: 'wedding-rsvp-result',
            ok: false,
            requestId: requestId,
            message: 'Data RSVP gagal disimpan. Periksa konfigurasi Google Sheets.',
        });
    }
}

function asPlainText(value) {
    const text = String(value);
    return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function createResponse(result) {
    const message = JSON.stringify(result).replace(/</g, '\\u003c');
    const html = '<!doctype html><html><body><script>window.parent.postMessage(' +
        message +
        ', "*");</script></body></html>';

    return HtmlService.createHtmlOutput(html)
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
