param([string]$OutputPath = (Join-Path (Split-Path $PSScriptRoot -Parent) "NeXo-dashboard-UIUX.zip"))
$ErrorActionPreference = "Stop"
if (Test-Path $OutputPath) { Remove-Item $OutputPath -Force }
Compress-Archive -Path (Join-Path $PSScriptRoot "*") -DestinationPath $OutputPath -Force
Write-Host "Paquete creado en: $OutputPath"
