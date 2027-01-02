# Credits

Where the pictures, sounds and fonts come from. Add a line for everything you add.

| What | From | Licence |
|---|---|---|
| Drawings, mascot, icons in `public/` | made for this kit, in code | same as this project |
| Game sounds | made by the browser, in code | same as this project |
| Icons | [Lucide](https://lucide.dev) | ISC |
| Fonts | [Fontsource](https://fontsource.org) packages | OFL-1.1 (each package has its own LICENSE file) |
| Drawing 3D figures | [three.js](https://threejs.org) 0.188, unchanged, Copyright 2010-2026 three.js authors | MIT, its text is below |
| Reading and writing video files | [Mediabunny](https://github.com/Vanilagy/mediabunny) 1.66.8, unchanged | MPL-2.0: free in any app; changes to Mediabunny itself must be published |
| Drawing 3D films frame by frame, only in the studio for an AI; fetched from npm when it is first needed, not in the package | [HyperFrames](https://github.com/heygen-com/hyperframes) 0.10.86 by HeyGen, unchanged | Apache-2.0 |
| Opening old kinds of video, `npm run ffmpeg`; a separate program in files of its own, not in this repository | [ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm) core 0.13.0, unchanged, with [FFmpeg](https://ffmpeg.org) and x264 | GPL-2.0-or-later: whoever passes the app on with it must also offer its source, which is at those addresses |
| Writing AAC sound where the browser can't | [@mediabunny/aac-encoder](https://github.com/Vanilagy/mediabunny) 1.66.8, unchanged, with parts of FFmpeg | MPL-2.0, LGPL-2.1 |
| Ready 3D heroes, `public/heroes` | our own [Comet Kit](https://github.com/GhostChatDev/Comet-Kit) | `public/heroes/LICENCE.txt` |
| Music | made by code in `src/edit/music/`, from our own ghost-coding-math-skills | MIT |
| Example pictures in the app, test clips in `tests/clips` | made by code | same as this project |
| Sounds of about 1,190 irregular words for the voice-over, `src/voice/odd.ts` (the voice itself is made by our own code) | [CMU Pronouncing Dictionary](http://www.speech.cs.cmu.edu/cgi-bin/cmudict), Copyright (C) 1993-2015 Carnegie Mellon University | BSD 2-clause: free in any app, this line and the notice in the file must stay |
| Looks and card kinds (`src/edit/looks.ts`, `cards.ts`), and the wipe, circle and zoom between shots (written anew after [gl-transitions](https://github.com/gl-transitions/gl-transitions)) | our own Ghost Video Lab | MIT |
| Handbook of the studio, `studio/handbook` | our own ghost-skills, [HyperFrames](https://github.com/heygen-com/hyperframes) by HeyGen, [Emil Kowalski's skills](https://github.com/emilkowalski/skills); what is from whom: `studio/handbook/SOURCES.md` | MIT, Apache-2.0, MIT; the licences are in `studio/handbook/licences` |
| Running the small AI | [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.31.1, unchanged | MIT |
| Hearing words | [Whisper tiny](https://github.com/openai/whisper) by OpenAI, as ONNX from onnx-community | MIT |
| Hearing whether somebody speaks | [Silero VAD](https://github.com/snakers4/silero-vad) 5 | MIT |
| Finding faces | [YuNet](https://github.com/opencv/opencv_zoo) 2023mar by Shiqi Yu | MIT |
| Voices and figures in `tests/ai-clips` | made by programs, see its README | same as this project |

## The word list's licence

The CMU Pronouncing Dictionary:

```text
Copyright (C) 1993-2015 Carnegie Mellon University. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions
are met:

1. Redistributions of source code must retain the above copyright
notice, this list of conditions and the following disclaimer.
The contents of this file are deemed to be source code.

2. Redistributions in binary form must reproduce the above copyright
notice, this list of conditions and the following disclaimer in
the documentation and/or other materials provided with the
distribution.

This work was supported in part by funding from the Defense Advanced
Research Projects Agency, the Office of Naval Research and the National
Science Foundation of the United States of America, and by member
companies of the Carnegie Mellon Sphinx Speech Consortium. We acknowledge
the contributions of many volunteers to the expansion and improvement of
this dictionary.

THIS SOFTWARE IS PROVIDED BY CARNEGIE MELLON UNIVERSITY ``AS IS'' AND
ANY EXPRESSED OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO,
THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR
PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL CARNEGIE MELLON UNIVERSITY
NOR ITS EMPLOYEES BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

## The licence of three.js

```text
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```
