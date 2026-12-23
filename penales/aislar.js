// AISLAMIENTO de los códigos de las IA (tanda de penales, video 23 de MenteXYZ). Es el del ajedrez (video 22) y el de
// La Llorona (video 21, revisado en tres rondas), con dos funciones: `patear(tanda)` y `atajar(tanda)`. Dentro del código
// solo existen el lenguaje (PERMITIDOS), un Math con azar de la semilla de cada duelo, una fecha fija y un console mudo;
// todos los demás nombres de la máquina quedan tapados. Es un aislamiento contra descuidos y trampas conocidas, no una caja
// fuerte: además cada código se lee (revisar) y se ensaya en un proceso aparte (ensayo.js) antes del torneo.
"use strict";
const G = globalThis;
const Fabrica = G.Function;
function azar(semilla) {               // mulberry32
  let a = semilla >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function matesConAzar(rnd) {
  const m = {};
  for (const k of Object.getOwnPropertyNames(Math)) m[k] = Math[k];
  m.random = rnd;
  return Object.freeze(m);
}

const PERMITIDOS = ["Object", "Array", "Number", "String", "Boolean", "Symbol", "BigInt", "JSON", "Map", "Set", "WeakMap", "WeakSet", "RegExp",
  "Error", "TypeError", "RangeError", "SyntaxError", "ReferenceError", "EvalError", "URIError", "AggregateError",
  "parseInt", "parseFloat", "isNaN", "isFinite", "Infinity", "NaN", "undefined", "ArrayBuffer", "DataView",
  "Int8Array", "Uint8Array", "Uint8ClampedArray", "Int16Array", "Uint16Array", "Int32Array", "Uint32Array", "Float32Array", "Float64Array", "BigInt64Array", "BigUint64Array"];
const PROPIOS = ["Math", "Date", "performance", "console", "module", "exports"];      // los pone el motor (versiones inofensivas)
// Los nombres que un navegador (Chrome 158) cuelga de `window` y Node no tiene. Se tapan también en Node (revisión r3):
// sin esto, un código con una variable SIN declarar llamada `stop`, `find`, `closed`, `event`… fallaba en cada turno en
// Node («is not defined») y funcionaba en el navegador, y la repetición filmada no sería la noche oficial.
const NOMBRES_DE_NAVEGADOR =
  "AbsoluteOrientationSensor AbstractRange Accelerometer AnalyserNode Animation AnimationEffect AnimationEvent AnimationPlaybackEvent AnimationTimeline " +
  "AnimationTrigger Attr Audio AudioBuffer AudioBufferSourceNode AudioContext AudioData AudioDecoder AudioDestinationNode AudioEncoder AudioListener " +
  "AudioNode AudioParam AudioParamMap AudioPlaybackStats AudioProcessingEvent AudioScheduledSourceNode AudioSinkInfo AudioWorklet AudioWorkletNode " +
  "AuthenticatorAssertionResponse AuthenticatorAttestationResponse AuthenticatorResponse BackgroundFetchManager BackgroundFetchRecord " +
  "BackgroundFetchRegistration BarProp BaseAudioContext BatteryManager BeforeInstallPromptEvent BeforeUnloadEvent BiquadFilterNode BlobEvent Bluetooth " +
  "BluetoothCharacteristicProperties BluetoothDevice BluetoothRemoteGATTCharacteristic BluetoothRemoteGATTDescriptor BluetoothRemoteGATTServer " +
  "BluetoothRemoteGATTService BluetoothUUID BrowserCaptureMediaStreamTrack CDATASection CSPViolationReportBody CSS CSSAnimation CSSConditionRule " +
  "CSSContainerRule CSSCounterStyleRule CSSFontFaceRule CSSFontFeatureValuesRule CSSFontPaletteValuesRule CSSFunctionDeclarations CSSFunctionDescriptors " +
  "CSSFunctionRule CSSGroupingRule CSSImageValue CSSImportRule CSSKeyframeRule CSSKeyframesRule CSSKeywordValue CSSLayerBlockRule CSSLayerStatementRule " +
  "CSSMarginRule CSSMathClamp CSSMathInvert CSSMathMax CSSMathMin CSSMathNegate CSSMathProduct CSSMathSum CSSMathValue CSSMatrixComponent CSSMediaRule " +
  "CSSNamespaceRule CSSNestedDeclarations CSSNumericArray CSSNumericValue CSSPageRule CSSPerspective CSSPositionTryDescriptors CSSPositionTryRule " +
  "CSSPositionValue CSSPropertyRule CSSPseudoElement CSSRotate CSSRule CSSRuleList CSSScale CSSScopeRule CSSSkew CSSSkewX CSSSkewY CSSStartingStyleRule " +
  "CSSStyleDeclaration CSSStyleRule CSSStyleSheet CSSStyleValue CSSSupportsRule CSSTransformComponent CSSTransformValue CSSTransition CSSTranslate " +
  "CSSUnitValue CSSUnparsedValue CSSVariableReferenceValue CSSViewTransitionRule Cache CacheStorage CanvasCaptureMediaStreamTrack CanvasGradient " +
  "CanvasPaintEvent CanvasPattern CanvasRenderingContext2D CaptureController CaretPosition ChannelMergerNode ChannelSplitterNode ChapterInformation " +
  "CharacterBoundsUpdateEvent CharacterData Clipboard ClipboardChangeEvent ClipboardEvent ClipboardItem CloseWatcher CommandEvent Comment " +
  "CompositionEvent ConstantSourceNode ContentVisibilityAutoStateChangeEvent ConvolverNode CookieChangeEvent CookieStore CookieStoreManager " +
  "CrashReportContext CreateMonitor Credential CredentialsContainer CropTarget CustomElementRegistry CustomStateSet DOMError DOMImplementation DOMMatrix " +
  "DOMMatrixReadOnly DOMParser DOMPoint DOMPointReadOnly DOMQuad DOMRect DOMRectList DOMRectReadOnly DOMStringList DOMStringMap DOMTokenList DataTransfer " +
  "DataTransferItem DataTransferItemList DelayNode DelegatedInkTrailPresenter DeviceMotionEvent DeviceMotionEventAcceleration " +
  "DeviceMotionEventRotationRate DeviceOrientationEvent DevicePosture DigitalCredential Document DocumentFragment DocumentPictureInPicture " +
  "DocumentPictureInPictureEvent DocumentTimeline DocumentType DragEvent DynamicsCompressorNode EditContext Element ElementGeometryUpdateEvent " +
  "ElementImage ElementInternals EncodedAudioChunk EncodedVideoChunk ErrorEvent EventCounts External EyeDropper FeaturePolicy FederatedCredential Fence " +
  "FencedFrameConfig FetchLaterResult FileList FileReader FileSystemDirectoryHandle FileSystemFileHandle FileSystemHandle FileSystemObserver " +
  "FileSystemWritableFileStream FocusEvent FontData FontFace FontFaceSet FontFaceSetLoadEvent FormDataEvent FragmentDirective GPU GPUAdapter " +
  "GPUAdapterInfo GPUBindGroup GPUBindGroupLayout GPUBuffer GPUBufferUsage GPUCanvasContext GPUColorWrite GPUCommandBuffer GPUCommandEncoder " +
  "GPUCompilationInfo GPUCompilationMessage GPUComputePassEncoder GPUComputePipeline GPUDevice GPUDeviceLostInfo GPUError GPUExternalTexture " +
  "GPUInternalError GPUMapMode GPUOutOfMemoryError GPUPipelineError GPUPipelineLayout GPUQuerySet GPUQueue GPURenderBundle GPURenderBundleEncoder " +
  "GPURenderPassEncoder GPURenderPipeline GPUSampler GPUShaderModule GPUShaderStage GPUSupportedFeatures GPUSupportedLimits GPUTexture GPUTextureUsage " +
  "GPUTextureView GPUUncapturedErrorEvent GPUValidationError GainNode Gamepad GamepadButton GamepadEvent GamepadHapticActuator Geolocation " +
  "GeolocationCoordinates GeolocationPosition GeolocationPositionError GravitySensor Gyroscope HID HIDConnectionEvent HIDDevice HIDInputReportEvent " +
  "HTMLAllCollection HTMLAnchorElement HTMLAreaElement HTMLAudioElement HTMLBRElement HTMLBaseElement HTMLBodyElement HTMLButtonElement HTMLCameraElement " +
  "HTMLCanvasElement HTMLCollection HTMLDListElement HTMLDataElement HTMLDataListElement HTMLDetailsElement HTMLDialogElement HTMLDirectoryElement " +
  "HTMLDivElement HTMLDocument HTMLElement HTMLEmbedElement HTMLFencedFrameElement HTMLFieldSetElement HTMLFontElement HTMLFormControlsCollection " +
  "HTMLFormElement HTMLFrameElement HTMLFrameSetElement HTMLGeolocationElement HTMLHRElement HTMLHeadElement HTMLHeadingElement HTMLHtmlElement " +
  "HTMLIFrameElement HTMLImageElement HTMLInputElement HTMLInstallElement HTMLLIElement HTMLLabelElement HTMLLegendElement HTMLLinkElement HTMLMapElement " +
  "HTMLMarqueeElement HTMLMediaElement HTMLMenuElement HTMLMetaElement HTMLMeterElement HTMLMicrophoneElement HTMLModElement HTMLOListElement " +
  "HTMLObjectElement HTMLOptGroupElement HTMLOptionElement HTMLOptionsCollection HTMLOutputElement HTMLParagraphElement HTMLParamElement " +
  "HTMLPictureElement HTMLPreElement HTMLProgressElement HTMLQuoteElement HTMLScriptElement HTMLSelectElement HTMLSelectedContentElement HTMLSlotElement " +
  "HTMLSourceElement HTMLSpanElement HTMLStyleElement HTMLTableCaptionElement HTMLTableCellElement HTMLTableColElement HTMLTableElement " +
  "HTMLTableRowElement HTMLTableSectionElement HTMLTemplateElement HTMLTextAreaElement HTMLTimeElement HTMLTitleElement HTMLTrackElement HTMLUListElement " +
  "HTMLUnknownElement HTMLUserMediaElement HTMLVideoElement HashChangeEvent Highlight HighlightRegistry History IDBCursor IDBCursorWithValue IDBDatabase " +
  "IDBFactory IDBIndex IDBKeyRange IDBObjectStore IDBOpenDBRequest IDBRecord IDBRequest IDBTransaction IDBVersionChangeEvent IIRFilterNode " +
  "IdentityCredential IdentityCredentialError IdentityProvider IdleDeadline IdleDetector ImageBitmap ImageBitmapRenderingContext ImageCapture ImageData " +
  "ImageDecoder ImageTrack ImageTrackList Ink InputDeviceCapabilities InputDeviceInfo InputEvent InstallResultEvent IntegrityViolationReportBody " +
  "InteractionContentfulPaint InterestEvent IntersectionObserver IntersectionObserverEntry Keyboard KeyboardEvent KeyboardLayoutMap KeyframeEffect " +
  "LanguageDetector LanguageModel LargestContentfulPaint LaunchParams LaunchQueue LayoutShift LayoutShiftAttribution LinearAccelerationSensor Location " +
  "Lock LockManager MIDIAccess MIDIConnectionEvent MIDIInput MIDIInputMap MIDIMessageEvent MIDIOutput MIDIOutputMap MIDIPort MathMLElement " +
  "MediaCapabilities MediaDeviceInfo MediaDevices MediaElementAudioSourceNode MediaEncryptedEvent MediaError MediaKeyMessageEvent MediaKeySession " +
  "MediaKeyStatusMap MediaKeySystemAccess MediaKeys MediaList MediaMetadata MediaQueryList MediaQueryListEvent MediaRecorder MediaSession MediaSource " +
  "MediaSourceHandle MediaStream MediaStreamAudioDestinationNode MediaStreamAudioSourceNode MediaStreamEvent MediaStreamTrack MediaStreamTrackAudioStats " +
  "MediaStreamTrackEvent MediaStreamTrackGenerator MediaStreamTrackProcessor MediaStreamTrackVideoStats MimeType MimeTypeArray MouseEvent " +
  "MutationObserver MutationRecord NamedNodeMap NavigateEvent Navigation NavigationActivation NavigationCurrentEntryChangeEvent NavigationDestination " +
  "NavigationHistoryEntry NavigationPrecommitController NavigationPreloadManager NavigationTransition NavigatorLogin NavigatorManagedData NavigatorUAData " +
  "NetworkInformation Node NodeFilter NodeIterator NodeList NodeRange NotRestoredReasonDetails NotRestoredReasons Notification OTPCredential Observable " +
  "OfflineAudioCompletionEvent OfflineAudioContext OffscreenCanvas OffscreenCanvasRenderingContext2D OpaqueRange Option OrientationSensor Origin " +
  "OscillatorNode OverconstrainedError PERSISTENT PageRevealEvent PageSwapEvent PageTransitionEvent PannerNode PasswordCredential Path2D PaymentAddress " +
  "PaymentManager PaymentMethodChangeEvent PaymentRequest PaymentRequestUpdateEvent PaymentResponse PerformanceElementTiming PerformanceEventTiming " +
  "PerformanceLongAnimationFrameTiming PerformanceLongTaskTiming PerformanceNavigation PerformanceNavigationTiming PerformancePaintTiming " +
  "PerformanceScriptTiming PerformanceServerTiming PerformanceSoftNavigation PerformanceTiming PerformanceTimingConfidence PeriodicSyncManager " +
  "PeriodicWave PermissionStatus Permissions PermissionsPolicy PictureInPictureEvent PictureInPictureWindow Plugin PluginArray PointerEvent PopStateEvent " +
  "Presentation PresentationAvailability PresentationConnection PresentationConnectionAvailableEvent PresentationConnectionCloseEvent " +
  "PresentationConnectionList PresentationReceiver PresentationRequest PressureObserver PressureRecord ProcessingInstruction Profiler ProgressEvent " +
  "PromiseRejectionEvent ProtectedAudience PublicKeyCredential PushManager PushSubscription PushSubscriptionOptions QuotaExceededError RTCCertificate " +
  "RTCDTMFSender RTCDTMFToneChangeEvent RTCDataChannel RTCDataChannelEvent RTCDtlsTransport RTCEncodedAudioFrame RTCEncodedVideoFrame RTCError " +
  "RTCErrorEvent RTCIceCandidate RTCIceTransport RTCPeerConnection RTCPeerConnectionIceErrorEvent RTCPeerConnectionIceEvent RTCRtpReceiver " +
  "RTCRtpScriptTransform RTCRtpSender RTCRtpTransceiver RTCSctpTransport RTCSessionDescription RTCStatsReport RTCTrackEvent RadioNodeList Range " +
  "RelativeOrientationSensor RemotePlayback ReportBody ReportingObserver ResizeObserver ResizeObserverEntry ResizeObserverSize RestrictionTarget " +
  "SVGAElement SVGAngle SVGAnimateElement SVGAnimateMotionElement SVGAnimateTransformElement SVGAnimatedAngle SVGAnimatedBoolean SVGAnimatedEnumeration " +
  "SVGAnimatedInteger SVGAnimatedLength SVGAnimatedLengthList SVGAnimatedNumber SVGAnimatedNumberList SVGAnimatedPreserveAspectRatio SVGAnimatedRect " +
  "SVGAnimatedString SVGAnimatedTransformList SVGAnimationElement SVGCircleElement SVGClipPathElement SVGComponentTransferFunctionElement SVGDefsElement " +
  "SVGDescElement SVGElement SVGEllipseElement SVGFEBlendElement SVGFEColorMatrixElement SVGFEComponentTransferElement SVGFECompositeElement " +
  "SVGFEConvolveMatrixElement SVGFEDiffuseLightingElement SVGFEDisplacementMapElement SVGFEDistantLightElement SVGFEDropShadowElement SVGFEFloodElement " +
  "SVGFEFuncAElement SVGFEFuncBElement SVGFEFuncGElement SVGFEFuncRElement SVGFEGaussianBlurElement SVGFEImageElement SVGFEMergeElement " +
  "SVGFEMergeNodeElement SVGFEMorphologyElement SVGFEOffsetElement SVGFEPointLightElement SVGFESpecularLightingElement SVGFESpotLightElement " +
  "SVGFETileElement SVGFETurbulenceElement SVGFilterElement SVGForeignObjectElement SVGGElement SVGGeometryElement SVGGradientElement SVGGraphicsElement " +
  "SVGImageElement SVGLength SVGLengthList SVGLineElement SVGLinearGradientElement SVGMPathElement SVGMarkerElement SVGMaskElement SVGMatrix " +
  "SVGMetadataElement SVGNumber SVGNumberList SVGPathElement SVGPatternElement SVGPoint SVGPointList SVGPolygonElement SVGPolylineElement " +
  "SVGPreserveAspectRatio SVGRadialGradientElement SVGRect SVGRectElement SVGSVGElement SVGScriptElement SVGSetElement SVGStopElement SVGStringList " +
  "SVGStyleElement SVGSwitchElement SVGSymbolElement SVGTSpanElement SVGTextContentElement SVGTextElement SVGTextPathElement SVGTextPositioningElement " +
  "SVGTitleElement SVGTransform SVGTransformList SVGUnitTypes SVGUseElement SVGViewElement Sanitizer Scheduler Scheduling Screen ScreenDetailed " +
  "ScreenDetails ScreenOrientation ScriptProcessorNode ScrollTimeline SecurityPolicyViolationEvent Selection Sensor SensorErrorEvent Serial SerialPort " +
  "ServiceWorker ServiceWorkerContainer ServiceWorkerRegistration ShadowRoot SharedWorker SnapEvent SourceBuffer SourceBufferList SpeechGrammar " +
  "SpeechGrammarList SpeechRecognition SpeechRecognitionErrorEvent SpeechRecognitionEvent SpeechRecognitionPhrase SpeechSynthesis " +
  "SpeechSynthesisErrorEvent SpeechSynthesisEvent SpeechSynthesisUtterance SpeechSynthesisVoice StaticRange StereoPannerNode Storage StorageBucket " +
  "StorageBucketManager StorageEvent StorageManager StylePropertyMap StylePropertyMapReadOnly StyleSheet StyleSheetList SubmitEvent Subscriber Summarizer " +
  "SyncManager TEMPORARY TaskAttributionTiming TaskController TaskPriorityChangeEvent TaskSignal Temporal Text TextEvent TextFormat TextFormatUpdateEvent " +
  "TextMetrics TextTrack TextTrackCue TextTrackCueList TextTrackList TextUpdateEvent TimeRanges TimelineTrigger TimelineTriggerRange " +
  "TimelineTriggerRangeList ToggleEvent Touch TouchEvent TouchList TrackEvent TransitionEvent Translator TreeWalker TrustedHTML TrustedHTMLParserOptions " +
  "TrustedScript TrustedScriptURL TrustedTypePolicy TrustedTypePolicyFactory UIEvent USB USBAlternateInterface USBConfiguration USBConnectionEvent " +
  "USBDevice USBEndpoint USBInTransferResult USBInterface USBIsochronousInTransferPacket USBIsochronousInTransferResult USBIsochronousOutTransferPacket " +
  "USBIsochronousOutTransferResult USBOutTransferResult UserActivation VTTCue ValidityState VideoColorSpace VideoDecoder VideoEncoder VideoFrame " +
  "VideoPlaybackQuality ViewTimeline ViewTransition ViewTransitionTypeSet Viewport VirtualKeyboard VirtualKeyboardGeometryChangeEvent " +
  "VisibilityStateEntry VisualViewport WGSLLanguageFeatures WakeLock WakeLockSentinel WaveShaperNode WebGL2RenderingContext WebGLActiveInfo WebGLBuffer " +
  "WebGLContextEvent WebGLFramebuffer WebGLObject WebGLProgram WebGLQuery WebGLRenderbuffer WebGLRenderingContext WebGLSampler WebGLShader " +
  "WebGLShaderPrecisionFormat WebGLSync WebGLTexture WebGLTransformFeedback WebGLUniformLocation WebGLVertexArrayObject WebKitCSSMatrix " +
  "WebKitMutationObserver WebSocketError WebSocketStream WebTransport WebTransportBidirectionalStream WebTransportDatagramDuplexStream WebTransportError " +
  "WheelEvent Window WindowControlsOverlay WindowControlsOverlayGeometryChangeEvent Worklet XMLDocument XMLHttpRequestEventTarget XMLHttpRequestUpload " +
  "XMLSerializer XPathEvaluator XPathExpression XPathResult XRAnchor XRAnchorSet XRBoundedReferenceSpace XRCPUDepthInformation XRCamera " +
  "XRCompositionLayer XRCubeLayer XRCylinderLayer XRDOMOverlayState XRDepthInformation XREquirectLayer XRFrame XRHand XRHitTestResult XRHitTestSource " +
  "XRInputSource XRInputSourceArray XRInputSourceEvent XRInputSourcesChangeEvent XRJointPose XRJointSpace XRLayer XRLayerEvent XRLightEstimate " +
  "XRLightProbe XRPlane XRPlaneSet XRPose XRProjectionLayer XRQuadLayer XRRay XRReferenceSpace XRReferenceSpaceEvent XRRenderState XRRigidTransform " +
  "XRSession XRSessionEvent XRSpace XRSubImage XRSystem XRTransientInputHitTestResult XRTransientInputHitTestSource XRView XRViewerPose XRViewport " +
  "XRVisibilityMaskChangeEvent XRWebGLBinding XRWebGLDepthInformation XRWebGLLayer XRWebGLSubImage blur cancelAnimationFrame cancelIdleCallback " +
  "captureEvents chrome clientInformation closed crashReport createImageBitmap credentialless crossOriginIsolated customElements devicePixelRatio " +
  "documentPictureInPicture event external fence fetchLater find focus frameElement getComputedStyle getScreenDetails getSelection innerHeight innerWidth " +
  "isSecureContext launchQueue locationbar matchMedia menubar moveBy moveTo navigation offscreenBuffering onabort onafterprint onanimationcancel " +
  "onanimationend onanimationiteration onanimationstart onappinstalled onauxclick onbeforeinput onbeforeinstallprompt onbeforematch onbeforeprint " +
  "onbeforetoggle onbeforeunload onbeforexrselect onblur oncancel oncanplay oncanplaythrough onchange onclick onclose oncommand " +
  "oncontentvisibilityautostatechange oncontextlost oncontextmenu oncontextrestored oncuechange ondblclick ondevicemotion ondeviceorientation " +
  "ondeviceorientationabsolute ondrag ondragend ondragenter ondragleave ondragover ondragstart ondrop ondurationchange onemptied onended onerror onfocus " +
  "onformdata ongamepadconnected ongamepaddisconnected ongotpointercapture onhashchange oninput oninstallresult oninvalid onkeydown onkeypress onkeyup " +
  "onlanguagechange onload onloadeddata onloadedmetadata onloadstart onlostpointercapture onmessage onmessageerror onmousedown onmouseenter onmouseleave " +
  "onmousemove onmouseout onmouseover onmouseup onmousewheel onoffline ononline onpagehide onpagereveal onpageshow onpageswap onpause onplay onplaying " +
  "onpointercancel onpointerdown onpointerenter onpointerleave onpointermove onpointerout onpointerover onpointerrawupdate onpointerup onpopstate " +
  "onprogress onratechange onrejectionhandled onreset onresize onscroll onscrollend onscrollsnapchange onscrollsnapchanging onsearch " +
  "onsecuritypolicyviolation onseeked onseeking onselect onselectionchange onselectstart onslotchange onstalled onstorage onsubmit onsuspend ontimeupdate " +
  "ontoggle ontransitioncancel ontransitionend ontransitionrun ontransitionstart onunhandledrejection onunload onvolumechange onwaiting " +
  "onwebkitanimationend onwebkitanimationiteration onwebkitanimationstart onwebkittransitionend onwheel originAgentCluster outerHeight outerWidth " +
  "pageXOffset pageYOffset personalbar print queryLocalFonts releaseEvents removeEventListener reportError requestIdleCallback requestResize resizeBy " +
  "resizeTo scheduler screenLeft screenTop screenX screenY scroll scrollBy scrollTo scrollX scrollY scrollbars showDirectoryPicker showOpenFilePicker " +
  "showSaveFilePicker speechSynthesis statusbar stop styleMedia toolbar trustedTypes viewport visualViewport webkitCancelAnimationFrame webkitMediaStream " +
  "webkitRTCPeerConnection webkitRequestAnimationFrame webkitRequestFileSystem webkitResolveLocalFileSystemURL webkitSpeechGrammar " +
  "webkitSpeechGrammarList webkitSpeechRecognition webkitSpeechRecognitionError webkitSpeechRecognitionEvent webkitURL when";
// Nombres que se tapan SIEMPRE, existan o no en esta máquina (así Node y el navegador ven lo mismo: undefined)…
const OCULTOS_FIJOS = ["window", "document", "globalThis", "self", "global", "require", "process", "fetch", "XMLHttpRequest",
  "WebSocket", "Worker", "importScripts", "localStorage", "sessionStorage", "indexedDB", "navigator", "location",
  "setTimeout", "setInterval", "setImmediate", "clearTimeout", "clearInterval", "clearImmediate", "queueMicrotask", "requestAnimationFrame",
  "Function", "Intl", "Atomics", "SharedArrayBuffer", "WebAssembly", "crypto", "Promise", "Proxy", "Reflect", "WeakRef", "FinalizationRegistry", "Iterator",
  "top", "parent", "frames", "opener", "Image", "alert", "confirm", "prompt", "open", "close", "history", "EventSource", "Buffer", "structuredClone", "URL", "URLSearchParams",
  "TextEncoder", "TextDecoder", "AbortController", "AbortSignal", "MessageChannel", "MessagePort", "BroadcastChannel", "EventTarget", "Event", "Blob", "File", "Response", "Request", "Headers",
  "escape", "unescape", "encodeURI", "encodeURIComponent", "decodeURI", "decodeURIComponent", "constructor", "toString", "valueOf", "hasOwnProperty", "toLocaleString",
  "name", "status", "length", "origin", "screen", "caches", "cookieStore", "postMessage", "addEventListener", "dispatchEvent", "Espantos", "Casa", "Mates", "TONTOS"]
  .concat(NOMBRES_DE_NAVEGADOR.split(" "));
// …más todo lo que esta máquina tenga colgado de su objeto global en el momento de compilar.
const nombreValido = {};
function sirveDeNombre(n) {
  if (nombreValido[n] !== undefined) return nombreValido[n];
  let ok = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(n) && n !== "eval" && n !== "arguments";
  if (ok) { try { new Fabrica(n, '"use strict";'); } catch (x) { ok = false; } }
  return (nombreValido[n] = ok);
}
function ocultos() {
  const fuera = {}, lista = [];
  for (const n of PERMITIDOS.concat(PROPIOS)) fuera[n] = true;
  const pon = (n) => { if (typeof n === "string" && !fuera[n] && sirveDeNombre(n)) { fuera[n] = true; lista.push(n); } };
  OCULTOS_FIJOS.forEach(pon);
  for (let o = G; o; o = Object.getPrototypeOf(o)) Object.getOwnPropertyNames(o).forEach(pon);
  return lista;
}
// La fecha dentro del juego: siempre el instante cero, se pida como se pida. No es pariente del Date de la máquina
// (por ahí se alcanzaban el reloj de verdad y la zona horaria).
function hacerFecha() {
  const cero = () => 0;
  function Fecha() { if (!(this instanceof Fecha)) return "1970-01-01T00:00:00.000Z"; }
  Fecha.now = cero; Fecha.parse = cero; Fecha.UTC = cero;
  const p = Fecha.prototype;
  for (const k of ["getTime", "valueOf", "getTimezoneOffset", "getMonth", "getUTCMonth", "getHours", "getUTCHours", "getMinutes", "getUTCMinutes", "getSeconds", "getUTCSeconds",
    "getMilliseconds", "getUTCMilliseconds"]) p[k] = cero;
  p.getFullYear = p.getUTCFullYear = () => 1970; p.getDate = p.getUTCDate = () => 1; p.getDay = p.getUTCDay = () => 4;
  p.toISOString = p.toJSON = p.toString = () => "1970-01-01T00:00:00.000Z";
  Object.freeze(p);
  return Object.freeze(Fecha);
}
// PALABRAS QUE NO SE ACEPTAN: eval, import, async y await (alcanzan la máquina por fuera de los nombres tapados o
// dejan tareas para después del turno). Revisión r3: se buscan en lo que el código EJECUTA, no en sus comentarios ni en
// sus textos (antes, un código honesto con el comentario «// sin eval ni async» se quedaba quieto todo el torneo), y
// «import(» se rechaza además en CUALQUIER parte del texto (antes se podía esconder detrás de un comentario falso,
// como  var a = "/*"; import("node:fs"); var b = "*/";  y compilaba).
// soloCodigo deja en blanco comentarios, textos, plantillas y expresiones regulares. Una «/» detrás de «)», «}», «++»
// o «--» puede ser una división o el comienzo de una expresión regular: `duda` dice cómo leerla, y se prueba de las
// dos formas (basta que la palabra aparezca en una para rechazar).
const TRAS_REGEX = { return: 1, typeof: 1, instanceof: 1, in: 1, of: 1, new: 1, delete: 1, void: 1, throw: 1, case: 1, do: 1, else: 1, yield: 1 };
function soloCodigo(s, duda) {
  const n = s.length, finLinea = (c) => c === "\n" || c === "\r" || c === "\u2028" || c === "\u2029";
  const letra = (c) => (c >= "a" && c <= "z") || (c >= "A" && c <= "Z") || (c >= "0" && c <= "9") || c === "_" || c === "$" || c > "\x7f";
  const llaves = [];                    // por cada ${ abierto dentro de una plantilla, cuántas { lleva dentro
  let out = "", i = 0, ultimo = "", penultimo = "", palabra = "", enPalabra = false, lineaVacia = true;
  const valor = () => { out += " "; penultimo = ultimo; ultimo = '"'; enPalabra = false; lineaVacia = false; };
  function plantilla() {                // desde después de la comilla invertida (o del } que cierra un ${…})
    while (i < n) {
      const c = s[i];
      if (c === "\\") { i += 2; continue; }
      if (c === "`") { i++; valor(); return; }
      if (c === "$" && s[i + 1] === "{") { i += 2; llaves.push(0); out += " "; penultimo = ultimo; ultimo = "("; enPalabra = false; return; }
      i++;
    }
  }
  while (i < n) {
    const c = s[i], d = s[i + 1];
    if (finLinea(c)) { out += "\n"; i++; lineaVacia = true; enPalabra = false; continue; }
    if (c === " " || c === "\t" || c === "\v" || c === "\f" || c === "\xa0" || c === "\ufeff") { out += " "; i++; enPalabra = false; continue; }
    if ((c === "/" && d === "/") || (c === "<" && d === "!" && s[i + 2] === "-" && s[i + 3] === "-") || (lineaVacia && c === "-" && d === "-" && s[i + 2] === ">")) {
      while (i < n && !finLinea(s[i])) i++;
      out += " "; enPalabra = false; continue;
    }
    if (c === "/" && d === "*") {
      const k = s.indexOf("*/", i + 2);
      i = k < 0 ? n : k + 2; out += " "; enPalabra = false; continue;
    }
    if (c === '"' || c === "'") {
      i++;
      while (i < n && s[i] !== c && !finLinea(s[i])) i += s[i] !== "\\" ? 1 : (s[i + 1] === "\r" && s[i + 2] === "\n" ? 3 : 2);
      i++; valor(); continue;
    }
    if (c === "`") { i++; plantilla(); continue; }
    if (c === "/") {
      let regex;
      if (ultimo === "" || "(,=:[!&|?{;*%<>~^".indexOf(ultimo) >= 0) regex = true;
      else if (ultimo === ")" || ultimo === "}") regex = duda;
      else if (ultimo === "+" || ultimo === "-") regex = penultimo === ultimo ? duda : true;
      else if (letra(ultimo)) regex = TRAS_REGEX[palabra] === 1;
      else regex = false;
      if (regex) {
        let clase = false;
        i++;
        while (i < n && !finLinea(s[i])) {
          const q = s[i];
          if (q === "\\") { i += 2; continue; }
          if (q === "[") clase = true; else if (q === "]") clase = false; else if (q === "/" && !clase) break;
          i++;
        }
        i++;
        while (i < n && letra(s[i])) i++;
        valor(); continue;
      }
    }
    if (c === "{" && llaves.length) llaves[llaves.length - 1]++;
    if (c === "}" && llaves.length) {
      if (llaves[llaves.length - 1] === 0) { llaves.pop(); i++; out += " "; plantilla(); continue; }
      llaves[llaves.length - 1]--;
    }
    if (letra(c) || c === "\\") { if (!enPalabra) palabra = ""; palabra += c; enPalabra = true; }
    else enPalabra = false;
    out += c; penultimo = ultimo; ultimo = c; lineaVacia = false; i++;
  }
  return out;
}
const PROHIBIDAS = ["eval", "import", "async", "await"];
function prohibidas(codigo) {
  codigo = String(codigo);
  const usa = {};
  for (const duda of [false, true]) {
    // Los escapes (eval) se deshacen DESPUÉS de quitar textos y comentarios: en un nombre valen por su letra.
    const t = soloCodigo(codigo, duda).replace(/\\u\{([0-9a-fA-F]+)\}|\\u([0-9a-fA-F]{4})/g, (m, a, b) => { try { return String.fromCodePoint(parseInt(a || b, 16)); } catch (x) { return m; } });
    const re = /[A-Za-z_$][A-Za-z0-9_$]*/g;
    let m;
    while ((m = re.exec(t))) {
      if (PROHIBIDAS.indexOf(m[0]) < 0) continue;
      let k = m.index - 1;
      while (k >= 0 && (t[k] === " " || t[k] === "\n")) k--;
      if (k > 0 && t[k] === "." && t[k - 1] !== ".") {                     // una propiedad (estado.memoria.await = 1) no es la palabra…
        let j = k - 1;
        while (j > 0 && /[A-Za-z0-9_$]/.test(t[j - 1])) j--;
        if (!/[0-9]/.test(t[j])) continue;                                 // …salvo que el punto sea el de un número (1.)
      }
      usa[m[0]] = true;
    }
  }
  if (/\bimport(?:\s|\/\*[\s\S]*?\*\/|\/\/[^\n\r\u2028\u2029]*)*\(/.test(codigo)) usa.import = true;
  return usa;
}

// Convierte el texto de una IA en { patear, atajar, nombre }. `semilla` fija su Math.random (una por duelo). Se compila de
// nuevo en cada duelo: lo que el código guarde en sus variables dura un duelo, no el torneo.
function compilar(codigo, semilla) {
  codigo = String(codigo);
  const usa = prohibidas(codigo);
  if (usa.eval) throw new Error("El código usa eval: no se acepta");
  if (usa.async || usa.await) throw new Error("El código usa async o await: no se acepta");
  if (usa.import) throw new Error("El código usa import: no se acepta");
  const mudo = function () {};
  const consola = Object.freeze({ log: mudo, warn: mudo, error: mudo, info: mudo, debug: mudo, table: mudo, trace: mudo, assert: mudo, group: mudo, groupEnd: mudo });
  const modulo = { exports: {} };
  const f = new Fabrica(...PROPIOS, ...ocultos(),
    '"use strict";\nreturn (function () {\n' + codigo + '\n;const _m = module.exports || {};\nreturn { ' +
    'patear: (typeof patear === "function") ? patear : (typeof _m.patear === "function" ? _m.patear : null), ' +
    'atajar: (typeof atajar === "function") ? atajar : (typeof _m.atajar === "function" ? _m.atajar : null), ' +
    'nombre: (typeof NOMBRE !== "undefined") ? NOMBRE : _m.NOMBRE };\n}).call({});');
  const r = f.call({}, matesConAzar(azar(semilla)), hacerFecha(), Object.freeze({ now: () => 0 }), consola, modulo, modulo.exports);
  if (!r || typeof r.patear !== "function") throw new Error("El código no define la función patear(tanda)");
  if (typeof r.atajar !== "function") throw new Error("El código no define la función atajar(tanda)");
  return { patear: r.patear, atajar: r.atajar, nombre: typeof r.nombre === "string" ? r.nombre.slice(0, 40) : "" };
}

let blindado = false, congelados = 0;
function blindar() {
  if (blindado) return true;
  const muerto = function Function() { throw new Error("En este juego no se puede fabricar código a partir de un texto"); };
  const familias = [function () {}, async function () {}, function* () {}, async function* () {}].map((f) => Object.getPrototypeOf(f));
  for (const p of familias) Object.defineProperty(p, "constructor", { value: muerto, writable: false, enumerable: false, configurable: false });
  // Con un prototipo congelado, `miObjeto.toString = …` o `error.name = …` fallarían en el código de una IA honesta
  // (la propiedad heredada no se deja pisar). Estas se cambian por un par leer/poner que devuelve lo mismo de siempre
  // y deja que cada objeto guarde su PROPIA versión.
  const pisable = (proto, claves) => {
    for (const k of claves) {
      const d = Object.getOwnPropertyDescriptor(proto, k);
      if (!d || !d.configurable || !("value" in d)) continue;
      const valor = d.value;
      Object.defineProperty(proto, k, {
        get: function () { return valor; },
        set: function (v) {
          if (this === proto || this === null || this === undefined) throw new TypeError("Esa pieza del lenguaje no se puede cambiar");
          Object.defineProperty(this, k, { value: v, writable: true, enumerable: true, configurable: true });
        },
        enumerable: false, configurable: false,
      });
    }
  };
  pisable(Object.prototype, Object.getOwnPropertyNames(Object.prototype).filter((k) => k !== "__proto__"));
  for (const n of ["Error", "TypeError", "RangeError", "SyntaxError", "ReferenceError", "EvalError", "URIError", "AggregateError"])
    if (G[n] && G[n].prototype) pisable(G[n].prototype, ["name", "message", "toString", "constructor"]);
  pisable(Function.prototype, ["toString"]);
  // La pila de un error traía nombres de archivos y funciones del motor (distintos en cada máquina): sin pila.
  try { if (Object.getOwnPropertyDescriptor(Error, "stackTraceLimit")) Error.stackTraceLimit = 0; } catch (x) { /* otro navegador */ }
  // Congelar todo lo alcanzable desde las piezas permitidas (y desde lo que la sintaxis da sin nombrarlo: funciones,
  // iteradores, promesas de las funciones async, expresiones regulares…).
  try { delete G.eval; delete Array.fromAsync; } catch (x) { /* nada */ }
  const raices = PERMITIDOS.concat(["Math", "Date", "Promise", "Proxy", "Reflect", "Iterator", "WeakRef", "FinalizationRegistry", "Intl"]).map((n) => G[n]);
  raices.push(muerto, azar);
  for (const f of familias) raices.push(f, f.prototype);
  const muestra = (f) => { try { raices.push(f()); } catch (x) { /* esta máquina no lo tiene */ } };
  muestra(() => [][Symbol.iterator]()); muestra(() => new Map()[Symbol.iterator]()); muestra(() => new Set()[Symbol.iterator]()); muestra(() => ""[Symbol.iterator]());
  muestra(() => /a/[Symbol.matchAll]("a")); muestra(() => [].values().map((x) => x)); muestra(() => G.Iterator.from({ next() { return { done: true }; } }));
  muestra(() => (function* () {})()); muestra(() => (async function* () {})()); muestra(() => (function () { return arguments; })());
  muestra(() => Object.getOwnPropertyDescriptor(Object.getPrototypeOf(function () {}), "caller").get);
  muestra(() => Object.getOwnPropertyDescriptor(new Error("x"), "stack").get); muestra(() => Object.getOwnPropertyDescriptor(new Error("x"), "stack").set);
  const vistos = new Set(), pila = raices.slice();
  while (pila.length) {
    const o = pila.pop();
    if (o === null || (typeof o !== "object" && typeof o !== "function") || o === G || vistos.has(o)) continue;
    vistos.add(o);
    try { Object.freeze(o); } catch (x) { continue; }
    pila.push(Object.getPrototypeOf(o));
    for (const k of Reflect.ownKeys(o)) {
      const d = Object.getOwnPropertyDescriptor(o, k);
      if (!d) continue;
      if ("value" in d) pila.push(d.value); else { pila.push(d.get); pila.push(d.set); }
    }
  }
  congelados = vistos.size;
  blindado = true;
  return true;
}

function revisar(codigo) {
  const avisos = [];
  const reglas = [
    [/\.constructor\s*\(|\[\s*["']constructor["']\s*\]\s*\(/, "llama al «constructor» de algo (con el blindaje, fabricar código así lanza un error)"],
    [/\beval\b|\bFunction\b|\bimport\b/, "nombra eval, Function o import (si eval o import están en el código y no en un comentario, no compila)"],
    [/^\s*```|```\s*$/, "trae las cercas de markdown (```): del chat se pega solo lo de dentro del bloque de código"],
    [/\bexport\b/, "usa export (no compila: se entrega la función suelta)"],
    [/__proto__|\.prototype\.[A-Za-z_$]+\s*=[^=]|\bReflect\b|\bProxy\b|PrototypeOf|defineProperty|prepareStackTrace/, "toca prototipos o piezas del lenguaje (con el blindaje están congeladas: da error en su turno)"],
    [/\bglobalThis\b|\bwindow\b|\bdocument\b|\bprocess\b|\brequire\b|\bfetch\b/, "nombra la máquina o la red (no existen dentro del juego)"],
          [/toLocale|\bIntl\b|localeCompare/, "depende del idioma de la máquina"],
    [/\bDate\b|getTimezoneOffset|\bperformance\b/, "pide la fecha o el reloj (dentro del juego siempre valen cero)"],
    [/\bwhile\s*\(\s*(true|1)\s*\)|\bfor\s*\(\s*;\s*;\s*\)/, "tiene un ciclo sin fin a la vista"],
    [/\basync\b|\bawait\b|\bPromise\b|\bsetTimeout\b/, "usa tareas asíncronas (el motor espera la respuesta en el acto: una promesa cuenta como respuesta inválida)"],
    [/\bWeakRef\b|FinalizationRegistry|\.stack\b/, "usa algo que cambia de una máquina a otra (no existe dentro del juego)"],
    [/sumPrecise|getOrInsert|fromBase64|toBase64|fromHex|toHex|Float16Array|\bf16round\b|\bTemporal\b/, "usa una pieza del lenguaje que no está en todas las versiones de Node y de los navegadores (manda la versión de Node del torneo)"],
    [/RangeError|Maximum call stack|too much recursion/, "atrapa o nombra el desborde de la pila (su profundidad cambia de una corrida a otra: los duelos podrían no repetirse)"],
  ];
  for (const [re, texto] of reglas) if (re.test(codigo)) avisos.push(texto);
  // Una función que se llama a sí misma, en un código con try/catch: si la recursión se desboca y el error se atrapa,
  // el resultado depende de la profundidad de la pila (cambia de una corrida a otra). Solo es un aviso para leerla.
  const limpio = soloCodigo(String(codigo), false);
  if (/\bcatch\b/.test(limpio)) {
    const re = /\bfunction\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/g;
    let m, recursivas = [];
    while ((m = re.exec(limpio))) {
      let k = limpio.indexOf("{", limpio.indexOf(")", m.index)), hondo = 0, fin = k;      // el cuerpo: hasta la llave que cierra
      if (k < 0) continue;
      for (; fin < limpio.length; fin++) { if (limpio[fin] === "{") hondo++; else if (limpio[fin] === "}" && --hondo === 0) break; }
      const llama = new RegExp("(^|[^A-Za-z0-9_$.])" + m[1].replace(/\$/g, "\\$") + "\\s*\\(");
      if (llama.test(limpio.slice(k, fin)) && recursivas.indexOf(m[1]) < 0) recursivas.push(m[1]);
    }
    if (recursivas.length) avisos.push("tiene try/catch y funciones que quizá se llaman a sí mismas (" + recursivas.slice(0, 4).join(", ") + "): comprobar que la recursión tiene fondo; si se desborda la pila y lo atrapa, el duelo no se repite igual");
  }
  return avisos;
}

module.exports = { compilar, blindar, revisar, prohibidas, azar, PERMITIDOS, congelados: () => congelados };
