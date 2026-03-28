document.addEventListener('DOMContentLoaded', () => {
    const analyzeBtn = document.getElementById('analyze-btn');
    const fileInput = document.getElementById('prescription-img');
    const imagePreview = document.getElementById('image-preview');
    const symptomInput = document.getElementById('symptom-input');
    const langSelect = document.getElementById('lang-select');
    const geminiKeyInput = document.getElementById('gemini-key');
    const gmapsKeyInput = document.getElementById('gmaps-key');
    
    const outputPanel = document.getElementById('output-panel');
    const statusCard = document.getElementById('status-card');
    const resultsGrid = document.getElementById('results-grid');
    const loader = document.getElementById('loader');
    
    const abdmBadge = document.getElementById('abdm-badge');
    const outLangLabel = document.getElementById('output-lang-label');
    const vernacInstructions = document.getElementById('vernacular-instructions');
    const medicineTbody = document.getElementById('medicine-tbody');
    const mapContainer = document.getElementById('map-container');

    let userLocation = null;
    let base64Image = null;

    // Handle Image upload preview
    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                imagePreview.src = event.target.result;
                imagePreview.classList.remove('hidden');
                // Extract base64 without the data URI prefix for Gemini API
                base64Image = event.target.result.split(',')[1];
            };
            reader.readAsDataURL(file);
        } else {
            imagePreview.classList.add('hidden');
            base64Image = null;
        }
    });

    analyzeBtn.addEventListener('click', async () => {
        const apiKey = geminiKeyInput.value.trim();
        const mapKey = gmapsKeyInput.value.trim();
        const symptoms = symptomInput.value.trim();
        const lang = langSelect.value;
        outLangLabel.textContent = lang;

        if (!apiKey) {
            alert('Please provide a Gemini API Key to proceed.');
            return;
        }
        if (!base64Image && !symptoms) {
            alert('Please upload a prescription image or provide text input.');
            return;
        }

        if (mapKey && !window.google) window.initMaps(mapKey);

        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                pos => { userLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude }; },
                err => { console.warn('Geolocation failed.', err); }
            );
        }

        setLoadingState(true);

        try {
            const result = await analyzePrescriptionWithGemini(base64Image, symptoms, lang, apiKey);
            displayResults(result);
            if (mapKey && userLocation) {
                 initMapEmbed(userLocation, mapKey);
            } else if (userLocation) {
                 // Open in browser if no embed key
                 mapContainer.innerHTML = `<a href="https://www.google.com/maps/search/Jan+Aushadhi+Kendra/@${userLocation.lat},${userLocation.lng},14z" target="_blank" class="primary-btn" style="text-decoration:none; display:inline-block;">Open Google Maps: Nearest Jan Aushadhi Kendra</a>`;
            }
        } catch (error) {
            console.error(error);
            alert('Analysis Error: ' + error.message);
            setLoadingState(false);
        }
    });

    function setLoadingState(isLoading) {
        if (isLoading) {
            analyzeBtn.classList.add('hidden');
            loader.classList.remove('hidden');
            outputPanel.classList.remove('disabled');
            statusCard.classList.remove('hidden');
            statusCard.innerHTML = '<span class="icon">🔄</span> Reading handwriting and verifying generic equivalents...';
            resultsGrid.classList.add('hidden');
            abdmBadge.classList.add('hidden');
        } else {
            analyzeBtn.classList.remove('hidden');
            loader.classList.add('hidden');
        }
    }

    async function analyzePrescriptionWithGemini(imageBase64, textInput, language, apiKey) {
        // Using explicitly requested model
        const targetModel = 'gemini-3-flash-preview';
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${apiKey}`;
        
         const prompt = `You are "Aushadhi Bridge", an AI designed to read messy handwritten prescriptions and convert them to affordable generic equivalents, translating dosage instructions so patients understand them.
        
        Optional User Symptoms/Query: "${textInput}"
        Output Language Required: ${language}

        Analyze the provided image (if any) and text.
        Respond ONLY with a valid JSON object matching this schema, completely without markdown formatting:
        {
          "vernacular_instructions": "Detailed plain language advice and dosage instructions written IN EXACTLY THE SELECTED LANGUAGE (${language}). If the image is illegible, state that in ${language}.",
          "medicines": [
             {
               "branded_name": "Name scrawled on prescription",
               "generic_equivalent": "The affordable pharmacological generic name (e.g. Paracetamol)",
               "purpose": "What this treats",
               "savings_percentage": "Estimated savings using generic (e.g. 60%)"
             }
          ]
        }`;

        let parts = [{ text: prompt }];
        if (imageBase64) {
            parts.push({
                inlineData: { mimeType: 'image/jpeg', data: imageBase64 }
            });
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: parts }],
                generationConfig: { temperature: 0.2 }
            })
        });

        if (!response.ok) {
            let errorDetails = response.statusText;
            try {
                const errorData = await response.json();
                if (errorData.error && errorData.error.message) {
                    errorDetails = errorData.error.message;
                }
            } catch (e) { } // Ignore parsing errors during error handling
            throw new Error(`[Model tried: ${targetModel}] ` + errorDetails);
        }

        const data = await response.json();
        const rawText = data.candidates[0].content.parts[0].text;
        
        const cleanText = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(cleanText);
    }

    function displayResults(data) {
        statusCard.classList.add('hidden');
        resultsGrid.classList.remove('hidden');
        abdmBadge.classList.remove('hidden'); // Mock ABDM verification success

        vernacInstructions.textContent = data.vernacular_instructions;

        medicineTbody.innerHTML = '';
        if (data.medicines && data.medicines.length > 0) {
            data.medicines.forEach(med => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${med.branded_name}</td>
                    <td>${med.generic_equivalent}</td>
                    <td>${med.purpose}</td>
                    <td>~${med.savings_percentage}</td>
                `;
                medicineTbody.appendChild(tr);
            });
        } else {
             medicineTbody.innerHTML = '<tr><td colspan="4">No medicines recognized.</td></tr>';
        }

        setLoadingState(false);
    }

    function initMapEmbed(location, mapKey) {
        mapContainer.innerHTML = `<iframe
            width="100%"
            height="100%"
            frameborder="0" style="border:0; border-radius: 8px;"
            referrerpolicy="no-referrer-when-downgrade"
            src="https://www.google.com/maps/embed/v1/search?key=${mapKey}&q=Jan+Aushadhi+Kendra&center=${location.lat},${location.lng}&zoom=14">
        </iframe>`;
    }
});
