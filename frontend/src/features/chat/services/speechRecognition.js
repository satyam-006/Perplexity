const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

let recognition = null;
let isListening = false;

export const initializeSpeechRecognition = () => {
    if (!SpeechRecognition) {
        console.error("Speech recognition is not supported.");
        return null;
    }

    recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = true;
    recognition.interimResults = true;

    return recognition;
};

export const startListening = (
    onResult,
    onError,
    onStart,
    onEnd
) => {
    if (!recognition) {
        initializeSpeechRecognition();
    }

    if (!recognition) {
        onError?.("Speech recognition is not supported.");
        return;
    }

    recognition.onstart = () => {
        isListening = true;
        onStart?.();
    };

    recognition.onresult = (event) => {
        let transcript = "";
        let finalTranscript = "";

        for (let i = 0; i < event.results.length; i++) {
            const result = event.results[i];
            const spokenText = result[0].transcript;

            transcript += spokenText;

            if (result.isFinal) {
                finalTranscript += spokenText;
            }
        }

        onResult?.(transcript, finalTranscript);
    };

    recognition.onerror = (event) => {
        isListening = false;
        onError?.(event.error);
    };

    recognition.onend = () => {
        isListening = false;
        onEnd?.();
    };

    try {
        recognition.start();
    } catch (error) {
        onError?.(error.message);
    }
};

export const stopListening = () => {
    if (recognition && isListening) {
        recognition.stop();
    }
};

export const abortListening = () => {
    if (recognition) {
        recognition.abort();
        isListening = false;
    }
};

export const getListeningStatus = () => isListening;