$excel = New-Object -ComObject Excel.Application
$excel.Visible = $true
$workbook = $excel.Workbooks.Add()

# --- 1. Criar Abas ---
$wsForm = $workbook.Sheets.Item(1)
$wsForm.Name = "Formulário"
$wsGer1 = $workbook.Sheets.Add()
$wsGer1.Name = "Subestação"
$wsDash = $workbook.Sheets.Add()
$wsDash.Name = "Dashboard"

# --- 2. Configurar Layout do Formulário (Estilo Site) ---
$wsForm.Cells.Item(4, 2) = "Técnico Responsável:"
$wsForm.Cells.Item(6, 2) = "Ordem de Manutenção:"
$wsForm.Cells.Item(8, 2) = "Local da Aplicação:"
$wsForm.Cells.Item(10, 2) = "Gerência:"
$wsForm.Cells.Item(12, 2) = "Assinado por:"

# Tabela de Materiais
$wsForm.Cells.Item(16, 2) = "Material Aplicado"
$wsForm.Cells.Item(16, 3) = "QT"
$wsForm.Cells.Item(16, 4) = "Preço"
$wsForm.Cells.Item(16, 5) = "Subtotal"

# Estética Básica
$wsForm.Columns.Item("B:E").ColumnWidth = 25
$wsForm.Range("B4:B12").Font.Bold = $true

# --- 3. Injetar VBA Code ---
$vbaCode = @"
Sub AdicionarLinhaMaterial()
    Dim ws As Worksheet
    Dim lastRow As Long
    Set ws = ThisWorkbook.Sheets("Formulário")
    lastRow = ws.Cells(ws.Rows.Count, "B").End(xlUp).Row
    If lastRow < 16 Then lastRow = 16
    ws.Rows(lastRow + 1).Insert Shift:=xlDown, CopyOrigin:=xlFormatFromLeftOrAbove
    ws.Cells(lastRow + 1, "E").Formula = "=C" & (lastRow + 1) & "*D" & (lastRow + 1)
End Sub

Sub EnviarDados()
    Dim wsForm As Worksheet, wsDest As Worksheet
    Dim gerencia As String
    Dim lastRowForm As Long, lastRowDest As Long
    Dim i As Long, startRow As Long
    Dim totalOrdem As Double
    Dim currentOM As String, currentTech As String, currentLocal As String
    
    Set wsForm = ThisWorkbook.Sheets("Formulário")
    gerencia = wsForm.Range("C10").Value
    currentTech = wsForm.Range("C4").Value
    currentOM = wsForm.Range("C6").Value
    currentLocal = wsForm.Range("C8").Value
    
    If gerencia = "" Or currentOM = "" Then
        MsgBox "Preencha a Gerência e a Ordem!", vbCritical
        Exit Sub
    End If
    
    Set wsDest = ThisWorkbook.Sheets(gerencia)
    lastRowForm = wsForm.Cells(wsForm.Rows.Count, "B").End(xlUp).Row
    lastRowDest = wsDest.Cells(wsDest.Rows.Count, "A").End(xlUp).Row
    If lastRowDest < 1 Then lastRowDest = 1 Else lastRowDest = lastRowDest + 2
    
    With wsDest.Range(wsDest.Cells(lastRowDest, 1), wsDest.Cells(lastRowDest, 7))
        .Value = Array("ORDEM", "LOCAL", "MATERIAL APLICADO", "QT", "PREÇO", "VALOR TOTAL", "VALOR DA ORDEM")
        .Interior.Color = RGB(0, 60, 60)
        .Font.Color = vbWhite
        .Font.Bold = True
    End With
    
    wsDest.Cells(lastRowDest + 1, 1).Value = currentOM
    wsDest.Cells(lastRowDest + 1, 2).Value = currentLocal
    wsDest.Cells(lastRowDest + 1, 1).Interior.Color = vbYellow
    wsDest.Cells(lastRowDest + 1, 2).Interior.Color = vbYellow
    
    startRow = lastRowDest + 2
    wsDest.Cells(startRow, 1).Value = currentTech
    wsDest.Cells(startRow, 1).Interior.Color = vbBlack
    wsDest.Cells(startRow, 1).Font.Color = vbWhite
    
    totalOrdem = 0
    For i = 17 To lastRowForm
        wsDest.Cells(startRow, 3).Value = wsForm.Cells(i, 2).Value
        wsDest.Cells(startRow, 4).Value = wsForm.Cells(i, 3).Value
        wsDest.Cells(startRow, 5).Value = wsForm.Cells(i, 4).Value
        wsDest.Cells(startRow, 6).Formula = "=D" & startRow & "*E" & startRow
        totalOrdem = totalOrdem + (wsForm.Cells(i, 3).Value * wsForm.Cells(i, 4).Value)
        startRow = startRow + 1
    Next i
    
    wsDest.Cells(lastRowDest + 1, 7).Value = totalOrdem
    wsDest.Cells(lastRowDest + 1, 7).Interior.Color = RGB(0, 32, 96)
    wsDest.Cells(lastRowDest + 1, 7).Font.Color = vbWhite
    wsDest.Columns("A:G").AutoFit
    MsgBox "Enviado!", vbInformation
End Sub
"@

# Nota: Injetar VBA via PowerShell exige que o usuário tenha "Acesso confiável ao modelo de objeto do projeto VBA" marcado nas configurações do Excel.
# Caso não consigamos injetar diretamente, salvaremos o arquivo e o usuário cola o código.

$path = "$HOME\Desktop\SistemaManutencao.xlsx"
$workbook.SaveAs($path)
Write-Host "Arquivo criado na Área de Trabalho: $path"
