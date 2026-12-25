# Adds new puzzles to app/puzzles.js and reshuffles the days that haven't happened yet.
#   mix-pool.ps1 -New new.txt   the file holds one puzzle per line, written like the lines in app/puzzles.js
# Days up to the day after tomorrow never move, so past puzzles, saved results and shared scores stay true everywhere in the world.
param([string]$New,[int]$Lead=10,[int]$Seed=(Get-Random),[datetime]$Today=(Get-Date),[switch]$DryRun)
$ErrorActionPreference='Stop'; $f=(Resolve-Path "$PSScriptRoot\..\app\puzzles.js").Path; $utf=New-Object Text.UTF8Encoding $false
$l=[IO.File]::ReadAllText($f).Replace("`r`n","`n").Split("`n"); $a=[array]::IndexOf($l,'const PUZZLES = ['); $b=$a; while($l[$b] -notmatch '^\]'){ $b++ }
if($a -lt 0){ throw 'No PUZZLES list found.' }
$old=@($l[($a+1)..($b-1)] | % { $_.TrimEnd().TrimEnd(',') }); $add=@(); if($New){ $add=@([IO.File]::ReadAllLines((Resolve-Path $New).Path) | ? { $_.Trim() } | % { '  '+$_.Trim().TrimEnd(',') }) }
$bad=@($old+$add | ? { $_ -notmatch "^  \{ title: '.+', hint: '.+ \}$" }); if($bad){ throw "Not a puzzle line: $($bad[0])" }
function Get-Field($x,$k){ [regex]::Match($x,"\b$k`: (\[[^\]]*\]|'(?:[^'\\]|\\.)*')").Groups[1].Value }
$day=($Today.Date-[datetime]'2026-12-24').Days+1; $keep=[Math]::Max(0,$day+2)
$fixed=@(for($i=0;$i -lt $keep;$i++){ $old[$i % $old.Count] }) # if the list had started again, the repeats become part of the past
$left=@($old | Select-Object -Skip $keep); $titles=@($old+$add | % { Get-Field $_ 'title' }); $twice=@($titles | Group-Object | ? Count -gt 1); if($twice){ throw "Title used twice: $($twice[0].Name)" }
$rnd=New-Object Random $Seed; $shuffle={ param($x) @($x | Sort-Object { $rnd.Next() }) }
$first=@(& $shuffle $add); $opening=@($first | Select-Object -First $Lead); $rest=New-Object Collections.ArrayList; foreach($x in (& $shuffle (@($first | Select-Object -Skip $Lead)+$left))){ [void]$rest.Add($x) }
$out=New-Object Collections.ArrayList; foreach($x in $fixed){ [void]$out.Add($x) }
function Test-Fresh($x){ $n=$out.Count; for($i=[Math]::Max(0,$n-3);$i -lt $n;$i++){ if((Get-Field $out[$i] 'leg') -eq (Get-Field $x 'leg')){ return $false } }; $n -eq 0 -or (Get-Field $out[$n-1] 'oleg') -ne (Get-Field $x 'oleg') }
$q=New-Object Collections.ArrayList; foreach($x in $opening){ [void]$q.Add($x) }
foreach($pool in $q,$rest){ while($pool.Count){ $i=0; while($i -lt $pool.Count -and -not (Test-Fresh $pool[$i])){ $i++ }; if($i -eq $pool.Count){ $i=0 }; [void]$out.Add($pool[$i]); $pool.RemoveAt($i) } } # the same legend waits three days when it can
for($i=0;$i -lt $keep;$i++){ if($out[$i] -cne $old[$i % $old.Count]){ throw 'A past day moved. Nothing was written.' } }
if($out.Count -ne $keep+$left.Count+$add.Count){ throw 'Puzzles went missing. Nothing was written.' }
if(-not $DryRun){ $t=@($l[0..$a])+@($out | % { "$_," })+@($l[$b..($l.Count-1)]); [IO.File]::WriteAllText($f,($t -join "`n"),$utf) }
"$($out.Count) daily puzzles: $keep fixed, $($add.Count) new. New ones start on $(([datetime]'2026-12-24').AddDays($keep).ToString('yyyy-MM-dd')) and the list lasts until $(([datetime]'2026-12-24').AddDays($out.Count-1).ToString('yyyy-MM-dd'))$(if($DryRun){' (dry run)'})"
