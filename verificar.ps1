# Verifica que ningun archivo del proyecto este vacio y crea un respaldo opcional.
# Uso:  .\verificar.ps1            -> lista el estado de cada archivo
#       .\verificar.ps1 -Respaldo  -> ademas crea respaldo\proyecto_AAAAMMDD_HHMMSS.zip
# (Archivo en ASCII a proposito: PowerShell 5.1 corrompe acentos en .ps1 sin BOM.)
param([switch]$Respaldo, [switch]$Silencioso)

$Root = $PSScriptRoot
$excluir = '\\(node_modules|venv|__pycache__|respaldo|\.git|dist)\\'
$archivos = Get-ChildItem -Path $Root -Recurse -File |
    Where-Object { $_.FullName -notmatch $excluir -and $_.Name -notin 'titulacion.db','package-lock.json' }

$vacios = @($archivos | Where-Object { $_.Length -eq 0 })

if (-not $Silencioso) {
    $archivos | Sort-Object FullName | ForEach-Object {
        $rel = $_.FullName.Substring($Root.Length + 1)
        $color = if ($_.Length -eq 0) { 'Red' } else { 'Green' }
        Write-Host ("{0,8}  {1}" -f $_.Length, $rel) -ForegroundColor $color
    }
    Write-Host ""
    Write-Host ("Total: {0} archivos, {1} vacios" -f @($archivos).Count, $vacios.Count)
}

if ($vacios.Count -gt 0) {
    if (-not $Silencioso) { Write-Host "ATENCION: hay archivos vacios. Si el proyecto esta en OneDrive, muevelo fuera de el." -ForegroundColor Red }
    exit 1
}

if ($Respaldo) {
    $dir = Join-Path $Root 'respaldo'
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    $zip = Join-Path $dir ("proyecto_{0}.zip" -f (Get-Date -Format 'yyyyMMdd_HHmmss'))
    Compress-Archive -Path $archivos.FullName -DestinationPath $zip -Force
    Write-Host "Respaldo creado: $zip" -ForegroundColor Green
}
exit 0

