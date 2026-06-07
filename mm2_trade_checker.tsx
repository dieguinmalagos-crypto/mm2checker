import React, { useState, useRef, useEffect } from 'react';

// Ícones em SVG inline para evitar dependências externas
const UploadIcon = () => (
  <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
);

const CheckIcon = () => (
  <svg className="w-6 h-6 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
);

const XIcon = () => (
  <svg className="w-6 h-6 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
);

const LoadingIcon = () => (
  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
);

export default function MM2TradeChecker() {
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [evaluationResult, setEvaluationResult] = useState(null);
  const [history, setHistory] = useState([]);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const handlePaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        // Verifica se o item colado é uma imagem
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile();
          if (file) {
            setSelectedImage(file);
            const reader = new FileReader();
            reader.onloadend = () => {
              setImagePreview(reader.result);
              setEvaluationResult(null); // Reseta resultado anterior
            };
            reader.readAsDataURL(file);
            break; // Para no primeiro arquivo de imagem encontrado
          }
        }
      }
    };

    // Adiciona o listener na janela inteira
    window.addEventListener('paste', handlePaste);

    // Limpeza quando o componente for desmontado
    return () => {
      window.removeEventListener('paste', handlePaste);
    };
  }, []);

  const handleImageUpload = (event) => {
    const file = event.target.files[0];
    if (file) {
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
        setEvaluationResult(null); // Resetar resultado anterior ao carregar nova imagem
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
        setEvaluationResult(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current.click();
  };

  const clearImage = () => {
    setSelectedImage(null);
    setImagePreview(null);
    setEvaluationResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const analyzeTrade = async () => {
    if (!selectedImage) return;

    setIsAnalyzing(true);
    setEvaluationResult(null);

    try {
      // Converter a imagem para base64 puro (remover o prefixo data:image/...)
      const base64Data = imagePreview.split(',')[1];
      const mimeType = selectedImage.type;

      // Construindo o payload para a API do Gemini
      const prompt = `
        Analise rigorosamente esta imagem de troca do jogo MM2.
        REGRA: Se o valor dos itens de CIMA for MENOR que os de BAIXO, é W. Se CIMA > BAIXO, é L. Iguais = F.
        Avalie com precisão visual as armas (Cromas, Divinas, etc), mas para ser rápido, NÃO explique.
        Retorne APENAS um JSON com o resultado final.
        Exemplo: {"status": "W"} // Use W, F ou L
      `;

      const payload = {
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: mimeType,
                  data: base64Data
                }
              }
            ]
          }
        ],
        generationConfig: {
          responseMimeType: "application/json"
        }
      };

      const apiKey = ""; // A chave será providenciada pelo Canvas
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`Erro na API: ${response.status}`);
      }

      const result = await response.json();
      
      if (result.candidates && result.candidates.length > 0 && result.candidates[0].content) {
        const jsonText = result.candidates[0].content.parts[0].text;
        const parsedResult = JSON.parse(jsonText);
        setEvaluationResult(parsedResult);
        
        // Adicionar ao histórico
        setHistory(prev => [{
            id: Date.now(),
            image: imagePreview,
            result: parsedResult
        }, ...prev].slice(0, 5)); // Manter apenas os 5 últimos
      } else {
        throw new Error("Resposta da API em formato inesperado.");
      }

    } catch (error) {
      console.error("Erro ao analisar imagem:", error);
      setEvaluationResult({
        status: "Error",
        comment: "Ocorreu um erro ao processar a imagem. Tente novamente com um print mais claro."
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-900 text-neutral-100 font-sans p-4 md:p-8 selection:bg-red-500 selection:text-white">
      <div className="max-w-5xl mx-auto">
        
        {/* Cabeçalho */}
        <header className="mb-8 text-center">
          <h1 className="text-4xl md:text-5xl font-black mb-2 tracking-tighter bg-clip-text text-transparent bg-gradient-to-r from-red-500 via-purple-500 to-red-600">
            MM2 TRADE CHECKER
          </h1>
          <p className="text-neutral-400 text-lg">Envie o print da troca e descubra se é Win, Fair ou Loss.</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Área Principal (Esquerda/Centro) */}
          <div className="lg:col-span-2 space-y-6">
            
            {}
            <div 
              className={`relative border-2 border-dashed rounded-2xl p-8 transition-all duration-300 flex flex-col items-center justify-center min-h-[300px]
                ${imagePreview ? 'border-red-500/50 bg-neutral-800/30' : 'border-neutral-700 hover:border-red-500 hover:bg-neutral-800/50'}
              `}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleImageUpload} 
                accept="image/*" 
                className="hidden"
              />

              {!imagePreview ? (
                <div className="text-center cursor-pointer" onClick={triggerFileInput}>
                  <div className="bg-neutral-800 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg shadow-black/20">
                    <UploadIcon />
                  </div>
                  {}
                  <p className="text-xl font-bold mb-2">Clique, arraste ou cole (Ctrl+V) a imagem aqui</p>
                  <p className="text-sm text-neutral-500">Tire um print da tela de troca completa do MM2</p>
                </div>
              ) : (
                <div className="w-full relative group">
                  <img src={imagePreview} alt="Trade Preview" className="w-full rounded-xl shadow-2xl max-h-[500px] object-contain bg-black/50" />
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-xl backdrop-blur-sm">
                    <div className="flex gap-4">
                      <button onClick={triggerFileInput} className="px-4 py-2 bg-neutral-700 hover:bg-neutral-600 rounded-lg font-medium transition-colors">
                        Trocar Imagem
                      </button>
                      <button onClick={clearImage} className="px-4 py-2 bg-red-600 hover:bg-red-500 rounded-lg font-medium transition-colors">
                        Remover
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {}
            {imagePreview && !evaluationResult && !isAnalyzing && (
              <button 
                onClick={analyzeTrade}
                className="w-full py-4 bg-gradient-to-r from-red-600 to-purple-600 hover:from-red-500 hover:to-purple-500 rounded-xl font-bold text-xl shadow-[0_0_20px_rgba(220,38,38,0.3)] transition-all transform hover:scale-[1.02] active:scale-[0.98]"
              >
                Avaliar Troca
              </button>
            )}

            {isAnalyzing && (
              <div className="w-full py-6 bg-neutral-800 rounded-xl flex flex-col items-center justify-center gap-3 border border-neutral-700">
                <LoadingIcon />
                <p className="text-red-400 font-medium animate-pulse">Consultando os deuses do valor do MM2...</p>
              </div>
            )}

            {evaluationResult && evaluationResult.status !== "Error" && (
              <div className={`p-6 rounded-2xl border-2 shadow-2xl animate-fade-in-up
                ${evaluationResult.status === 'W' ? 'bg-green-900/20 border-green-500' : 
                  evaluationResult.status === 'F' ? 'bg-yellow-900/20 border-yellow-500' : 
                  'bg-red-900/20 border-red-500'}
              `}>
                <div className="flex items-center justify-center py-8">
                  <span className={`text-7xl font-black tracking-widest drop-shadow-2xl
                    ${evaluationResult.status === 'W' ? 'text-green-400' : 
                      evaluationResult.status === 'F' ? 'text-yellow-400' : 
                      'text-red-400'}
                  `}>
                    {evaluationResult.status === 'W' ? 'WIN' : evaluationResult.status === 'F' ? 'FAIR' : 'LOSS'}
                  </span>
                </div>

                <button onClick={clearImage} className="w-full mt-6 py-4 bg-neutral-800 hover:bg-neutral-700 rounded-xl font-bold text-lg transition-colors border border-neutral-700 hover:border-neutral-500">
                  Avaliar Nova Troca
                </button>
              </div>
            )}

            {evaluationResult && evaluationResult.status === "Error" && (
              <div className="p-6 rounded-2xl bg-red-900/30 border border-red-500/50 text-center">
                <XIcon className="w-12 h-12 mx-auto text-red-500 mb-3" />
                <p className="text-red-300 font-medium">{evaluationResult.comment}</p>
                <button onClick={clearImage} className="mt-4 px-6 py-2 bg-neutral-800 rounded-lg hover:bg-neutral-700">Tentar Novamente</button>
              </div>
            )}

          </div>

          {}
          <div className="space-y-6">
            
            {/* Dicas */}
            <div className="bg-neutral-800/40 rounded-2xl p-6 border border-neutral-800">
              <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                <span className="text-purple-400">💡</span> Dicas Pro
              </h3>
              <ul className="space-y-3 text-sm text-neutral-400">
                <li className="flex gap-2"><CheckIcon className="w-5 h-5 flex-shrink-0 text-neutral-600" /> Cromas costumam ter alta demanda, mas o valor flutua muito.</li>
                <li className="flex gap-2"><CheckIcon className="w-5 h-5 flex-shrink-0 text-neutral-600" /> Fique de olho na regra de ouro: se você dá lixo e recebe ouro, nós aprovamos (W).</li>
                <li className="flex gap-2"><CheckIcon className="w-5 h-5 flex-shrink-0 text-neutral-600" /> Tire prints com boa qualidade para a IA não confundir uma Seer com uma Plasmablade.</li>
              </ul>
            </div>

            {/* Histórico da Sessão */}
            <div className="bg-neutral-800/40 rounded-2xl p-6 border border-neutral-800">
              <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                <span className="text-red-400">📜</span> Recentes
              </h3>
              
              {history.length === 0 ? (
                <p className="text-neutral-500 text-sm italic text-center py-4">Nenhuma troca avaliada ainda.</p>
              ) : (
                <div className="space-y-4">
                  {history.map((item) => (
                    <div key={item.id} className="flex gap-3 items-center p-2 rounded-lg hover:bg-neutral-800/80 transition-colors">
                      <div className="w-16 h-16 rounded bg-neutral-900 flex-shrink-0 overflow-hidden border border-neutral-700">
                        <img src={item.image} alt="Histórico" className="w-full h-full object-cover opacity-80" />
                      </div>
                      <div className="flex-1 min-w-0 flex items-center">
                        <span className={`font-black text-xl px-3 py-1 rounded-md ${
                          item.result.status === 'W' ? 'text-green-400 bg-green-400/10' : 
                          item.result.status === 'F' ? 'text-yellow-400 bg-yellow-400/10' : 'text-red-400 bg-red-400/10'
                        }`}>
                          {item.result.status === 'W' ? 'WIN' : item.result.status === 'F' ? 'FAIR' : 'LOSS'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        </div>
        
      </div>
      
      {/* Estilos Globais para Animações */}
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in-up {
          animation: fadeInUp 0.5s ease-out forwards;
        }
      `}} />
    </div>
  );
}