# Home header video

Only Home’s All section renders the supplied `hero-vt.mp4` as the full header background,
starting at screen y=0 behind the status bar, delivery estimate and address.
It adds no separate banner height. The video and text share the same visible scroll movement. The video fades
out instead of remaining pinned beneath the status bar; status/search surfaces
fade to white using the same scroll progress. A pale sky tint joins the lower
video edge to the search/category area without a dark band.

`HomeHeaderVideoPlayer` uses the SDK-compatible `expo-video` player: muted,
looping at 0.6× speed, cached, without playback controls or background audio. Navigation,
AppState and Reduce Motion control playback. A network/player error removes
the banner without leaving a black panel or blocking Home interactions.

The optional-native-module guard keeps older installed binaries usable.
Rebuild Android/iOS to display video; a Metro reload alone cannot add native
modules. Native runtime identities were advanced to keep OTA bundles separate
from older binaries. No background-playback or PiP permissions are added.

Section selection explicitly controls visibility; matching a category colour
to the Home palette never enables the video accidentally. Other sections
keep their own header background. The search surface retains 28 px top
corners against a pale backdrop when it becomes sticky.
