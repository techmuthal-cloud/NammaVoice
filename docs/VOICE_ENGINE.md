# Voice engine

Select kn-IN or en-IN explicitly and offer hi-IN where tested. Check Web Speech availability at runtime. Begin only after user action, show recording status and an explicit stop control, and preserve finalized segments for review. Keep interim text separate so final events do not duplicate words. Offer typed input on denied permission, unsupported browsers, no speech, timeout or network failure.

Treat recognition text as provisional. Let users correct an accent or code-switching error without repeating the full report. In noise, prompt a short retry and preserve edits. Use speech synthesis with an available matching voice, allow mute/cancel, and mirror every spoken prompt as text. Pause synthesis while recording. BHASHINI remains optional and requires documented availability and privacy behavior before use.
