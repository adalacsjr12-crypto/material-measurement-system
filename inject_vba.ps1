try {
    # Tenta obter a instância aberta do Excel
    $excel = [Runtime.InteropServices.Marshal]::GetActiveObject('Excel.Application')
    $workbook = $excel.ActiveWorkbook
    
    if ($workbook.Name -ne "Pasta1" -and $workbook.Name -notlike "Workbook*") {
        # Se o nome for diferente, talvez o usuário já tenha salvo. Vamos prosseguir com o Ativo.
    }

    $wsForm = $workbook.Sheets.Item("Formulário")

    # Código VBA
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
    
    On Error Resume Next
    Set wsDest = ThisWorkbook.Sheets(gerencia)
    On Error GoTo 0
    
    If wsDest Is Nothing Then
        MsgBox "A aba '" & gerencia & "' não existe!", vbCritical
        Exit Sub
    End If
    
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
        wsDest.Cells(startRow, 6).Value = wsForm.Cells(i, 5).Value
        totalOrdem = totalOrdem + wsForm.Cells(lastRowForm, 5).Value
        startRow = startRow + 1
    Next i
    
    wsDest.Cells(lastRowDest + 1, 7).Value = totalOrdem
    wsDest.Cells(lastRowDest + 1, 7).Interior.Color = RGB(0, 32, 96)
    wsDest.Cells(lastRowDest + 1, 7).Font.Color = vbWhite
    wsDest.Columns("A:G").AutoFit
    MsgBox "Enviado com sucesso!", vbInformation
End Sub
"@

    # Tenta adicionar o código ao projeto VBA
    try {
        $vbProject = $workbook.VBProject
        $module = $vbProject.VBComponents.Add(1) # 1 = vbext_ct_StdModule
        $module.CodeModule.AddFromString($vbaCode)
        Write-Host "VBA Code Injected Successfully."

        # Adiciona botões se o código foi injetado
        $btnEnviar = $wsForm.Buttons().Add(350, 50, 100, 30)
        $btnEnviar.Caption = "ENVIAR"
        $btnEnviar.OnAction = "EnviarDados"

        $btnAddRow = $wsForm.Buttons().Add(350, 90, 100, 30)
        $btnAddRow.Caption = "ADICIONAR ITEM"
        $btnAddRow.OnAction = "AdicionarLinhaMaterial"

    } catch {
        Write-Warning "Não foi possível injetar o código automaticamente. O Excel bloqueia acesso programático às Macros por segurança."
        Write-Host "Verifique se 'Acesso confiável ao modelo de objeto do projeto VBA' está ativado nas Opções do Excel > Central de Confiabilidade."
    }

} catch {
    Write-Error "Não foi possível encontrar uma instância aberta do Excel."
}
