param([int]$Port=8123,[string]$Root)
if(-not $Root){$Root=(Resolve-Path "$PSScriptRoot\..").Path}
$Root=[IO.Path]::GetFullPath($Root)
$l=New-Object System.Net.HttpListener
$l.Prefixes.Add("http://localhost:$Port/"); $l.Start()
Write-Host "Serving $Root on http://localhost:$Port/"
$t=@{'.html'='text/html; charset=utf-8';'.js'='text/javascript; charset=utf-8';'.css'='text/css; charset=utf-8';'.json'='application/json';'.pdf'='application/pdf';'.png'='image/png';'.svg'='image/svg+xml'}
while($l.IsListening){
  $c=$l.GetContext()
  try{
    $p=[Uri]::UnescapeDataString($c.Request.Url.AbsolutePath); if($p.EndsWith('/')){$p+='index.html'}
    $f=[IO.Path]::GetFullPath((Join-Path $Root $p.TrimStart('/')))
    if($f.StartsWith($Root+'\') -and (Test-Path -LiteralPath $f -PathType Leaf)){
      $b=[IO.File]::ReadAllBytes($f); $x=$t[[IO.Path]::GetExtension($f)]; if(-not $x){$x='application/octet-stream'}
      $c.Response.ContentType=$x; $c.Response.Headers.Add('Cache-Control','no-store'); $c.Response.OutputStream.Write($b,0,$b.Length)
    } else {$c.Response.StatusCode=404}
  }catch{}
  try{$c.Response.Close()}catch{}
}
