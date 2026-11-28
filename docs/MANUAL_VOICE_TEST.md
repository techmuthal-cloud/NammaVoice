# Manual Real-Microphone Testing Guide

Automated text extraction tests (30-example and 100-example suites) do **not** verify physical microphone speech-to-text accuracy. Run the following manual checks in Chrome or Edge on `http://localhost:3000/report`:

1. **Kannada (`kn-IN`)**: Select Kannada, tap microphone, allow permission, speak `"ನಮ್ಮ ಬೀದಿಯಲ್ಲಿ ನಾಲ್ಕು ದಿನಗಳಿಂದ ನೀರು ಬರುತ್ತಿಲ್ಲ"`, verify interim/final transcript and extraction.
2. **Hindi (`hi-IN`)**: Select Hindi, speak `"सड़क पर बड़ा गड्ढा है"`, verify transcript and category.
3. **English (`en-IN`)**: Select English, speak `"Deep pothole near Government School for 3 days"`, verify category, duration, and landmark.
4. **Mixed-language**: Speak `"ನಮ್ಮ area ಅಲ್ಲಿ four days ಇಂದ water supply ಇಲ್ಲ"`, verify extraction.
5. **Permission denial & silence**: Deny microphone permission and verify typed fallback remains active; stay silent and verify recognition stops cleanly without infinite listening.
6. **Assistant self-capture prevention**: Enable voice playback and verify assistant spoken reply does not get recorded as citizen input.
