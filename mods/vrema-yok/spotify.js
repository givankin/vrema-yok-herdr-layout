// Reads the Spotify app on this Mac through AppleScript. No login, no network. Pure.
const everyMs=5000;
// pgrep first: naming an app that is missing or closed makes AppleScript look for it or start it.
const tell=lines=>["-c",'/usr/bin/pgrep -xq Spotify || exit 0; exec /usr/bin/osascript "$@"',"sh",
  ...['if application "Spotify" is running then','tell application "Spotify"',...lines,"end tell","end if"].flatMap(l=>["-e",l])];
export const shell="/bin/sh";
export const readArgs=tell(["if player state is stopped then return \"\"","set sep to character id 31",
  "return (player state as string) & sep & (name of current track) & sep & (artist of current track)"]);
export const toggleArgs=tell(["playpause"]);

// {playing,label}, or null when there is nothing to show.
export function parseTrack(stdout) {
  const [state,name,artist]=String(stdout||"").trim().split("\x1f").map(s=>s.replace(/\s+/g," ").trim());
  if(!name||(state!=="playing"&&state!=="paused")) return null;
  return {playing:state==="playing",label:artist?artist+" – "+name:name};
}

export const trackDue=({now,last,busy})=>!busy&&now-last>=everyMs;
