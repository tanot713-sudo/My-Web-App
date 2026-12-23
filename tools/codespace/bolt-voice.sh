#!/bin/sh
# เสียง Bolt พูด "Tanot" (หุ่นยนต์): สังเคราะห์จากหน่วยเสียงด้วย espeak-ng แล้วผสมคลื่นหุ่นยนต์ด้วย ffmpeg · รันจากรากของ repo
# เปลี่ยนการออกเสียง = แก้หน่วยเสียงใน [[...]]
set -e
t=$(mktemp -d)
espeak-ng -v en-us -s 115 -p 72 -w "$t/a.wav" "[[ta:n'0t]]" 2>/dev/null
ffmpeg -loglevel error -y -i "$t/a.wav" -af "silenceremove=start_periods=1:start_threshold=-45dB,asetrate=22050*1.12,aresample=44100,aeval='val(0)*(0.55+0.45*sin(2*PI*62*t))',aecho=0.8:0.6:9|17:0.45|0.3,highpass=f=140,lowpass=f=7000,loudnorm=I=-15:TP=-1.5,aresample=44100" -ac 1 -b:a 64k assets/games/bolt-tanot.mp3
rm -r "$t"
