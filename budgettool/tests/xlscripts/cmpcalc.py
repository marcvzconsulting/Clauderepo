import sys, openpyxl
orig, rec = sys.argv[1], sys.argv[2]
wf = openpyxl.load_workbook(orig)
wv = openpyxl.load_workbook(orig, data_only=True)
wr = openpyxl.load_workbook(rec, data_only=True)
nf = bad = 0
for ws in wf.worksheets:
    if ws.sheet_state != 'visible': continue
    for row in ws.iter_rows():
        for c in row:
            if isinstance(c.value, str) and c.value.startswith('='):
                nf += 1
                a = wv[ws.title][c.coordinate].value
                b = wr[ws.title][c.coordinate].value
                if a is None or b is None or (isinstance(a,(int,float)) and abs(a-b) > 1e-6*max(1,abs(b))) or (not isinstance(a,(int,float)) and a != b):
                    bad += 1
                    if bad < 15: print('DIFF', ws.title, c.coordinate, c.value[:60], 'cached', a, 'LO', b)
print('formulas', nf, 'mismatches', bad)
