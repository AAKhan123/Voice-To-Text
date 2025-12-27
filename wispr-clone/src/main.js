const startBtn = document.getElementById("start");
const stopBtn = document.getElementById("stop");
const output = document.getElementById("output");

let audioContext;
let processor;
let input;
let stream;
let socket;

const DEEPGRAM_API_KEY = "033df9dfb346ba924c0c18ad0ec0a12d576b8481";

startBtn.onclick = async () => {
  startBtn.disabled = true;
  stopBtn.disabled = false;
  output.value = "";

  stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true
    }
  });


  audioContext = new AudioContext({ sampleRate: 16000 });
  input = audioContext.createMediaStreamSource(stream);

  processor = audioContext.createScriptProcessor(4096, 1, 1);

  socket = new WebSocket(
    "wss://api.deepgram.com/v1/listen\
?model=nova-2\
&language=en-IN\
&encoding=linear16\
&sample_rate=16000\
&punctuate=true\
&smart_format=true\
&diarize=false",
    ["token", DEEPGRAM_API_KEY]
  );


  socket.onmessage = (message) => {
    const data = JSON.parse(message.data);
    const transcript = data.channel?.alternatives[0]?.transcript;
    if (data.is_final && transcript?.trim()) {
      output.value += transcript.trim() + " ";
      autoResize(output);
    }

  };

  processor.onaudioprocess = (event) => {
    if (socket.readyState === WebSocket.OPEN) {
      const inputData = event.inputBuffer.getChannelData(0);
      const buffer = new ArrayBuffer(inputData.length * 2);
      const view = new DataView(buffer);

      let offset = 0;
      for (let i = 0; i < inputData.length; i++, offset += 2) {
        let sample = Math.max(-1, Math.min(1, inputData[i]));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      }

      socket.send(buffer);
    }
  };

  input.connect(processor);
  processor.connect(audioContext.destination);
};

stopBtn.onclick = () => {
  startBtn.disabled = false;
  stopBtn.disabled = true;

  processor.disconnect();
  input.disconnect();
  audioContext.close();

  stream.getTracks().forEach(track => track.stop());
  socket.close();
};



function autoResize(textarea) {
  textarea.style.height = "auto";
  textarea.style.height = textarea.scrollHeight + "px";
}

