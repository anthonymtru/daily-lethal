# Lists the cards of one set from Riot's official card gallery, and marks the ones this project doesn't have yet.
#   gallery.ps1                       which sets the gallery holds, and how many cards each
#   gallery.ps1 -Set LEG -Out x.json  that set's cards, one line per card (alternate art merged), with cost, text, tags and picture id
#   gallery.ps1 -Pictures x.txt       downloads pictures into app/img; the file has "key pictureId" on each line
param([string]$Set,[string]$Out,[string]$Pictures)
$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol='Tls12'
$root=(Resolve-Path "$PSScriptRoot\..").Path; $utf=New-Object Text.UTF8Encoding $false
if($Pictures){
  $n=0; foreach($l in [IO.File]::ReadAllLines($Pictures)){ $k,$id=$l.Trim() -split ' '; if(-not $id){continue}; if($id -notmatch '-\d+x\d+$'){$id+='-744x1039'}
    if($k -notmatch '^[\w-]+$' -or $id -notmatch '^[0-9a-f]{40}-\d+x\d+$'){ "SKIPPED odd line: $l"; continue }
    $f="$root\app\img\$k.webp"; if(Test-Path $f){continue}
    Invoke-WebRequest "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/$id.png?accountingTag=RB&w=600&fm=webp&q=80" -OutFile $f -UseBasicParsing -TimeoutSec 30; $n++ }
  "$n pictures downloaded"; return }
$html=(Invoke-WebRequest 'https://playriftbound.com/en-us/card-gallery/' -UseBasicParsing -TimeoutSec 60)
$html=[Text.Encoding]::UTF8.GetString($html.RawContentStream.ToArray())
$m=[regex]::Match($html,'(?s)<script id="__NEXT_DATA__"[^>]*>(.*?)</script>'); if(-not $m.Success){ throw 'The gallery page has changed: no __NEXT_DATA__ in it.' }
Add-Type -AssemblyName System.Web.Extensions
$s=New-Object System.Web.Script.Serialization.JavaScriptSerializer; $s.MaxJsonLength=200MB; $s.RecursionLimit=200
$script:items=$null
function Find-Cards($o){ if($script:items){return}
  if($o -is [Collections.IDictionary]){ if($o.ContainsKey('cards') -and $o['cards'] -is [Collections.IDictionary] -and $o['cards'].ContainsKey('items')){ $script:items=$o['cards']['items']; return }; foreach($v in $o.Values){ Find-Cards $v } }
  elseif($o -is [object[]]){ foreach($v in $o){ Find-Cards $v } } }
Find-Cards ($s.DeserializeObject($m.Groups[1].Value)); if(-not $script:items){ throw 'The gallery page has changed: no card list in it.' }
function Get-In($o){ foreach($k in $args){ if($o -is [Collections.IDictionary] -and $o.ContainsKey($k)){$o=$o[$k]}else{return $null} }; ,$o }
function Get-Ids($a){ (@($a|%{$_}|%{ if($_ -is [Collections.IDictionary]){ $_['id'] } }) -join '+') }
function Get-Text($h){ if(-not $h){return ''}; $t=[Net.WebUtility]::HtmlDecode([Net.WebUtility]::HtmlDecode(($h -replace '<br ?/?>',' ' -replace '<[^>]+>',' '))); ($t -replace ':rb_might:','Might' -replace ':rb_energy_(\w+):','{$1}' -replace ':rb_rune_(\w+):','<$1>' -replace ':rb_exhaust:','EXHAUST' -replace '\s+',' ').Trim() }
$cards=foreach($c in $script:items){ [pscustomobject]@{ set="$(Get-In $c 'set' 'value' 'id')"; num="$($c['collectorNumber'])"; name=$c['name']; full="$(Get-In $c 'cardImage' 'accessibilityText')"; type=(Get-Ids (Get-In $c 'cardType' 'type')); super=(Get-Ids (Get-In $c 'cardType' 'superType')); domains=(Get-Ids (Get-In $c 'domain' 'values'))
  energy=(Get-In $c 'energy' 'value' 'id'); power=(Get-In $c 'power' 'value' 'id'); might=(Get-In $c 'might' 'value' 'id'); bonus=(Get-In $c 'mightBonus' 'value' 'id'); tags=(@((Get-In $c 'tags' 'tags')|%{$_}|%{$_}) -join ','); text=(Get-Text (Get-In $c 'text' 'richText' 'body')); effect=(Get-Text (Get-In $c 'effect' 'richText' 'body'))
  picture=([regex]::Match("$(Get-In $c 'cardImage' 'url')",'game_data_live/([^.?]+)').Groups[1].Value) } }
if(-not $Set){ $cards | Group-Object set | % { "{0,-6} {1} cards" -f $_.Name,$_.Count }; return }
$have=[IO.File]::ReadAllText("$root\app\images.js"); $l=@($cards | ? { $_.set -eq $Set -and $_.type -ne "rune" } | Sort-Object { [int]([regex]::Match($_.num,'\d+').Value) } | Group-Object { (($_.full -replace "\([^)]*\)","") -replace "\s+"," ").Trim() } | % { $h=$_.Group | ? { $_.picture -and $have.Contains(($_.picture -split "-")[0]) }; $c=$_.Group[0]; $c | Add-Member known ([bool]$h) -PassThru })
if($Out){ [IO.File]::WriteAllText($Out,(ConvertTo-Json @($l) -Depth 4),$utf) }
"$Set`: $($l.Count) different cards, $(@($l | ? { $_.known }).Count) already pictured here"
