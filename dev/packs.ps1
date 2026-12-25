# Bundles more card pictures into app/pack, for the Claude page, which may hold only 512 files.
#   packs.ps1 -Cards "key key key" [-Per 6]   adds new packs to app/pack and lists them in app/images.js
param([Parameter(Mandatory)][string]$Cards,[int]$Per=6)
$ErrorActionPreference='Stop'; $app=(Resolve-Path "$PSScriptRoot\..\app").Path; $utf=New-Object Text.UTF8Encoding $false; $f="$app\images.js"
$js=[IO.File]::ReadAllText($f); $m=[regex]::Match($js,'(?s)const PACKS = `([^`]*)`'); if(-not $m.Success){ throw 'No PACKS list in images.js.' }
$nl=if($m.Value.Contains("`r`n")){"`r`n"}else{"`n"}; $lines=New-Object Collections.ArrayList; foreach($l in ($m.Groups[1].Value -split "\r?\n")){ [void]$lines.Add($l) }
$have=@($lines | % { $_ -split ' ' }); $new=@($Cards -split '\s+' | ? { $_ } | Select-Object -Unique | ? { $have -notcontains $_ })
$gone=@($new | ? { -not (Test-Path "$app\img\$_.webp") }); if($gone){ throw "No picture for: $($gone -join ' ')" }
$from=$lines.Count
for($i=0;$i -lt $new.Count;$i+=$Per){ $g=@($new[$i..([Math]::Min($i+$Per,$new.Count)-1)])
  $t=@($g | % { $k=if($_ -match '-'){"'$_'"}else{$_}; "$k`: 'data:image/webp;base64,$([Convert]::ToBase64String([IO.File]::ReadAllBytes("$app\img\$_.webp")))'" })
  [IO.File]::WriteAllText("$app\pack\$($lines.Count).js","Object.assign(PIC, {`n$($t -join ",`n")`n});`n",$utf); [void]$lines.Add($g -join ' ') }
[IO.File]::WriteAllText($f,$js.Substring(0,$m.Groups[1].Index)+($lines -join $nl)+$js.Substring($m.Groups[1].Index+$m.Groups[1].Length),$utf)
"$($new.Count) pictures in $($lines.Count-$from) new packs ($from to $($lines.Count-1))"
