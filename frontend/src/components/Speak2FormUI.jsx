import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

const Speak2FormUI = () => {
    const [isRecording, setIsRecording] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [liveTranscript, setLiveTranscript] = useState("");
    const [errorMsg, setErrorMsg] = useState("");
    const [successStatus, setSuccessStatus] = useState(false);
    const [submittedData, setSubmittedData] = useState(null);

    const [formData, setFormData] = useState({
        first_name: '',
        second_name: '',
        dob: '',
        job: '',
        age: '',
        email: '',
        address: '',
        mobile_number: ''
    });

    const recognitionRef = useRef(null);

    // Initialize Web Speech API
    useEffect(() => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRecognition) {
            recognitionRef.current = new SpeechRecognition();
            recognitionRef.current.continuous = true;
            recognitionRef.current.interimResults = true;

            recognitionRef.current.onresult = (event) => {
                let currentTranscript = "";
                for (let i = 0; i < event.results.length; i++) {
                    const result = event.results[i];
                    const phrase = result[0].transcript;
                    currentTranscript += phrase;
                    
                    if (result.isFinal) {
                        const lowerPhrase = phrase.toLowerCase().trim();
                        if (lowerPhrase.includes("scroll down")) {
                            window.scrollBy({ top: 500, behavior: 'smooth' });
                        } else if (lowerPhrase.includes("scroll up")) {
                            window.scrollBy({ top: -500, behavior: 'smooth' });
                        } else if (lowerPhrase.includes("stop recording") || lowerPhrase === "stop" || lowerPhrase.includes("submit form") || lowerPhrase.includes("submit the form")) {
                            const isSubmit = lowerPhrase.includes("submit");
                            
                            setTimeout(() => {
                                if (recognitionRef.current) {
                                    recognitionRef.current.stop();
                                    setIsRecording(false);
                                    
                                    let cleanText = currentTranscript
                                        .replace(/stop recording|stop/gi, "")
                                        .replace(/submit the form|submit form/gi, "")
                                        .trim();
                                        
                                    if (cleanText.length > 0) {
                                        sendTextToBackend(cleanText, isSubmit);
                                    } else if (isSubmit) {
                                        document.getElementById("submit-btn")?.click();
                                    }
                                }
                            }, 100);
                        }
                    }
                }
                setLiveTranscript(currentTranscript);
            };

            recognitionRef.current.onerror = (event) => {
                setErrorMsg(`Speech recognition error: ${event.error}`);
                stopRecording();
            };
        } else {
            setErrorMsg("Your browser does not support the Web Speech API. Please use Chrome or Edge.");
        }
    }, []);

    const toggleRecording = () => {
        if (isRecording) {
            stopRecording();
        } else {
            startRecording();
        }
    };

    const startRecording = () => {
        setErrorMsg("");
        setLiveTranscript("");
        setSuccessStatus(false);
        if (recognitionRef.current) {
            recognitionRef.current.start();
            setIsRecording(true);
        }
    };

    const stopRecording = () => {
        if (recognitionRef.current && isRecording) {
            recognitionRef.current.stop();
            setIsRecording(false);
            if (liveTranscript.trim().length > 0) {
                sendTextToBackend(liveTranscript);
            }
        }
    };

    const sendTextToBackend = async (text, autoSubmit = false) => {
        setIsProcessing(true);
        try {
            const response = await fetch('http://localhost:8000/api/v1/process-text', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: text }),
            });

            if (!response.ok) throw new Error("Backend processing failed.");

            const result = await response.json();
            if (result.status === "success") {
                let finalData = null;
                setFormData(prevData => {
                    const updatedData = { ...prevData };
                    for (const [key, value] of Object.entries(result.data)) {
                        if (value && value.trim() !== '') {
                            updatedData[key] = value;
                        }
                    }
                    finalData = updatedData;
                    return updatedData;
                });
                
                if (autoSubmit) {
                    setTimeout(() => setSubmittedData(finalData), 100);
                }
                
                setSuccessStatus(true);
                setTimeout(() => setSuccessStatus(false), 3000); // Hide success badge after 3s
            }
        } catch (error) {
            setErrorMsg(error.message);
        } finally {
            setIsProcessing(false);
        }
    };

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setSubmittedData(formData);
    };

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 font-sans">
            <div className="max-w-2xl w-full bg-white rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 overflow-hidden transition-all">

                {/* Header & Recording Area */}
                <div className="bg-slate-900 p-10 text-white relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-indigo-500/20 to-purple-500/20 opacity-50"></div>

                    <div className="relative z-10 flex flex-col items-center">
                        <h2 className="text-3xl font-bold mb-2 tracking-tight">Speak2Form</h2>
                        <p className="text-slate-400 mb-8 text-center max-w-md text-sm">
                            Press the microphone and speak naturally. Our NLP engine will extract your details instantly.
                        </p>

                        <button
                            onClick={toggleRecording}
                            disabled={isProcessing}
                            className={`
                group relative flex items-center justify-center w-24 h-24 rounded-full transition-all duration-300 ease-out shadow-lg
                ${isRecording
                                    ? 'bg-red-500 hover:bg-red-600 scale-110 shadow-red-500/50 animate-pulse'
                                    : isProcessing
                                        ? 'bg-slate-700 cursor-not-allowed'
                                        : 'bg-indigo-600 hover:bg-indigo-700 hover:scale-105 shadow-indigo-600/40'}
              `}
                        >
                            {isProcessing ? <Loader2 className="w-10 h-10 animate-spin text-white" />
                                : isRecording ? <MicOff className="w-10 h-10 text-white" />
                                    : <Mic className="w-10 h-10 text-white" />}
                        </button>

                        {/* Live Transcript Display */}
                        <div className="mt-8 min-h-[60px] flex items-center justify-center w-full">
                            {liveTranscript ? (
                                <p className="text-lg font-medium text-indigo-100 text-center italic animate-fade-in-up">
                                    "{liveTranscript}"
                                </p>
                            ) : (
                                <p className="text-sm text-slate-500 tracking-widest uppercase">
                                    {isRecording ? "Listening..." : "Ready"}
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Form Area */}
                <div className="p-10">
                    {errorMsg && (
                        <div className="mb-6 p-4 bg-red-50 text-red-700 rounded-xl flex items-center gap-3 border border-red-100">
                            <AlertCircle className="w-5 h-5 flex-shrink-0" />
                            <p className="text-sm font-medium">{errorMsg}</p>
                        </div>
                    )}

                    {successStatus && (
                        <div className="mb-6 p-4 bg-emerald-50 text-emerald-700 rounded-xl flex items-center gap-3 border border-emerald-100 animate-fade-in">
                            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
                            <p className="text-sm font-medium">Entities successfully extracted and mapped!</p>
                        </div>
                    )}

                    <form className="space-y-5" onSubmit={handleSubmit}>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-slate-700 ml-1">First Name</label>
                                <input type="text" name="first_name" value={formData.first_name || ''} onChange={handleChange}
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all outline-none text-slate-800 placeholder-slate-400" placeholder="Auto-filled from voice" />
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-slate-700 ml-1">Second Name</label>
                                <input type="text" name="second_name" value={formData.second_name || ''} onChange={handleChange}
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all outline-none text-slate-800 placeholder-slate-400" placeholder="Auto-filled from voice" />
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-slate-700 ml-1">Date of Birth (DOB)</label>
                                <input type="text" name="dob" value={formData.dob || ''} onChange={handleChange}
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all outline-none text-slate-800 placeholder-slate-400" placeholder="Auto-filled from voice" />
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-slate-700 ml-1">Job</label>
                                <input type="text" name="job" value={formData.job || ''} onChange={handleChange}
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all outline-none text-slate-800 placeholder-slate-400" placeholder="Auto-filled from voice" />
                            </div>
                            
                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-slate-700 ml-1">Age</label>
                                <input type="text" name="age" value={formData.age || ''} onChange={handleChange}
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all outline-none text-slate-800 placeholder-slate-400" placeholder="Auto-filled from voice" />
                            </div>
                            
                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-slate-700 ml-1">Email</label>
                                <input type="text" name="email" value={formData.email || ''} onChange={handleChange}
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all outline-none text-slate-800 placeholder-slate-400" placeholder="Auto-filled from voice" />
                            </div>
                            
                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-slate-700 ml-1">Address</label>
                                <input type="text" name="address" value={formData.address || ''} onChange={handleChange}
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all outline-none text-slate-800 placeholder-slate-400" placeholder="Auto-filled from voice" />
                            </div>
                            
                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-slate-700 ml-1">Mobile Number</label>
                                <input type="text" name="mobile_number" value={formData.mobile_number || ''} onChange={handleChange}
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all outline-none text-slate-800 placeholder-slate-400" placeholder="Auto-filled from voice" />
                            </div>
                        </div>
                        
                        <div className="pt-4 flex justify-end">
                            <button id="submit-btn" type="submit" className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition-colors shadow-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                                Submit Form
                            </button>
                        </div>
                    </form>

                    {submittedData && (
                        <div className="mt-10 p-8 bg-slate-900 text-slate-100 rounded-2xl shadow-lg border border-slate-800 animate-fade-in-up">
                            <h3 className="text-xl font-bold mb-6 text-white border-b border-slate-700 pb-4">Submitted Details</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-8">
                                {Object.entries(submittedData).map(([key, value]) => (
                                    <div key={key} className="flex flex-col">
                                        <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold mb-1">
                                            {key.replace('_', ' ')}
                                        </span>
                                        <span className="text-base font-medium text-indigo-200">
                                            {value || <span className="text-slate-600 italic">Not provided</span>}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Speak2FormUI;