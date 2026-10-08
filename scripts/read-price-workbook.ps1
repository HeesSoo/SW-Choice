param([Parameter(Mandatory=$true)][string]$Path)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $Path))
function Read-XmlEntry([string]$Name) {
    $entry = $archive.GetEntry($Name)
    if (-not $entry) { throw "Missing workbook entry: $Name" }
    $reader = [IO.StreamReader]::new($entry.Open())
    try { return [xml]$reader.ReadToEnd() } finally { $reader.Dispose() }
}
try {
    $stringsXml = Read-XmlEntry 'xl/sharedStrings.xml'
    $strings = @($stringsXml.sst.si | ForEach-Object {
        ($_.SelectNodes('.//*[local-name()="t"]') | ForEach-Object { $_.InnerText }) -join ''
    })
    $sheet = Read-XmlEntry 'xl/worksheets/sheet1.xml'
    $rows = @($sheet.worksheet.sheetData.row | ForEach-Object {
        $values = [ordered]@{ row = [int]$_.r }
        foreach ($cell in $_.c) {
            if ($null -eq $cell.v) { continue }
            $column = $cell.r -replace '\d', ''
            if ($cell.t -eq 's') { $values[$column] = $strings[[int]$cell.v] }
            elseif ($cell.t -eq 'e') { throw "Excel error at $($cell.r)" }
            else { $values[$column] = [double]::Parse($cell.v, [Globalization.CultureInfo]::InvariantCulture) }
        }
        if ($values.Contains('A')) { [pscustomobject]$values }
    })
    ConvertTo-Json -InputObject $rows -Depth 5 -Compress
} finally { $archive.Dispose() }
