// -------------------- VARIABLES GLOBALES --------------------
let routine = []; // Lista de ejercicios de la rutina
let caloriesHistory = JSON.parse(localStorage.getItem("caloriesHistory")) || [];
let timerInterval;
let spotifyToken, spotifyPlayer;

// -------------------- GOOGLE LOGIN --------------------
function handleGoogleSignIn(response){
    // Parsear JWT para obtener info del usuario
    const user = parseJwt(response.credential);
    alert(`Bienvenido ${user.name}`);

    // Mostrar secciones de la app
    document.getElementById("profile").style.display="block";
    document.getElementById("timerSection").style.display="block";
    document.getElementById("routineSection").style.display="block";
    document.getElementById("caloriesHistory").style.display="block";
    document.getElementById("spotifyControls").style.display="block";

    // Cargar rutinas y mostrar historial
    loadRoutine();
    updateCaloriesHistoryDisplay();

    // Obtener datos de Google Fit
    getGoogleFitData();
}

// Función para decodificar JWT
function parseJwt(token){
    let base64 = token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
    return JSON.parse(decodeURIComponent(atob(base64).split('').map(c => 
        '%' + ('00'+c.charCodeAt(0).toString(16)).slice(-2)
    ).join('')));
}

// -------------------- GOOGLE FIT --------------------
async function getGoogleFitData(){
    const token = localStorage.getItem('googleAccessToken');
    if(!token) return;

    const now = Date.now();
    const oneHourAgo = now - 3600000; // últimos 60 min

    const response = await fetch('https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            aggregateBy:[{dataTypeName:"com.google.calories.expended"}],
            bucketByTime:{durationMillis:3600000},
            startTimeMillis: oneHourAgo,
            endTimeMillis: now
        })
    });

    const data = await response.json();
    console.log('Google Fit:', data);
    // Aquí puedes procesar y añadir al historial de calorías
}

// -------------------- SPOTIFY --------------------
const spotifyClientId="TU_SPOTIFY_CLIENT_ID";
const redirectUri=window.location.origin+'/';
const scopes='streaming user-read-email user-read-private user-modify-playback-state';

// Conectar Spotify
function connectSpotify(){
    const authUrl = `https://accounts.spotify.com/authorize?client_id=${spotifyClientId}&response_type=token&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scopes)}`;
    window.location = authUrl;
}

// Obtener token de Spotify después del login
window.addEventListener('load',()=>{
    if(window.location.hash){
        const hash = window.location.hash.substring(1);
        const params = new URLSearchParams(hash);
        const token = params.get('access_token');
        if(token){
            spotifyToken = token;
            localStorage.setItem('spotifyToken',token);
            initializeSpotifyPlayer();
        }
    }
});

// Inicializar player de Spotify
function initializeSpotifyPlayer(){
    if(!spotifyToken) return;
    window.onSpotifyWebPlaybackSDKReady = ()=>{
        spotifyPlayer = new Spotify.Player({
            name:'App Gimnasio Player',
            getOAuthToken: cb => { cb(spotifyToken); },
            volume:0.5
        });

        // Conectar y manejar eventos
        spotifyPlayer.addListener('ready', ({device_id}) => console.log('Spotify listo. Device ID', device_id));
        spotifyPlayer.connect();
    };
}

// Controles de Spotify
function playPauseSpotify(){ if(spotifyPlayer) spotifyPlayer.togglePlay(); }
function nextTrackSpotify(){ if(spotifyPlayer) spotifyPlayer.nextTrack(); }
function previousTrackSpotify(){ if(spotifyPlayer) spotifyPlayer.previousTrack(); }

// -------------------- TEMPORIZADOR --------------------
function startTimer(){
    let time = parseInt(document.getElementById("exerciseTime").value);
    const display = document.getElementById("timerDisplay");
    const beep = document.getElementById("beep");

    if(timerInterval) clearInterval(timerInterval);
    display.textContent = time;

    // 15 segundos de preparación
    let prep = 15;
    const prepInterval = setInterval(()=>{
        display.textContent = `Prep: ${prep}s`;
        beep.play();
        prep--;
        if(prep<0){
            clearInterval(prepInterval);
            // Iniciar temporizador principal
            timerInterval = setInterval(()=>{
                time--;
                display.textContent = time;
                if(time <=5 && time>0) beep.play(); // Pitidos últimos 5 segundos
                if(time<=0){
                    beep.play();
                    clearInterval(timerInterval);
                    notifyEndExercise("Ejercicio terminado!");
                }
            },1000);
        }
    },1000);
}

// -------------------- NOTIFICACIONES --------------------
async function notifyEndExercise(text){
    if(Notification.permission === "granted"){
        await new Notification(text);
    } else {
        Notification.requestPermission();
    }
}

// -------------------- RUTINAS --------------------
function addExercise(){
    const name = document.getElementById("exerciseName").value;
    const dur = parseInt(document.getElementById("exerciseDuration").value);
    if(!name || !dur) return;
    routine.push({name, duration: dur});
    renderRoutine();
}

function renderRoutine(){
    const list = document.getElementById("routineList");
    list.innerHTML="";
    routine.forEach((ex,i)=> list.innerHTML+=`<li>${ex.name} - ${ex.duration}s</li>`);
}

function startRoutine(){
    let i=0;
    if(routine.length===0) return;

    const nextExercise = ()=>{
        if(i>=routine.length) return;
        alert(`Siguiente: ${routine[i].name} (${routine[i].duration}s)`);
        document.getElementById("exerciseTime").value = routine[i].duration;
        startTimer();
        i++;
        setTimeout(nextExercise, routine[i-1].duration*1000 + 15000); // +15s preparación
    };
    nextExercise();
}

function saveRoutine(){ localStorage.setItem("routine",JSON.stringify(routine)); }
function loadRoutine(){ routine=JSON.parse(localStorage.getItem("routine"))||[]; renderRoutine(); }

// -------------------- IMC --------------------
function calculateBMI(){
    const w = parseFloat(document.getElementById("weight").value);
    const h = parseFloat(document.getElementById("height").value)/100;
    if(!w || !h) return;
    const bmi = w/(h*h);
    document.getElementById("bmiResult").textContent = `IMC: ${bmi.toFixed(2)}`;
}

// -------------------- HISTORIAL DE CALORÍAS --------------------
function updateCaloriesHistoryDisplay(){
    const sec = document.getElementById("caloriesHistory");
    sec.innerHTML = "<h2>Historial de calorías</h2><ul>" + caloriesHistory.map(c=>`<li>${c}</li>`).join("") + "</ul>";
}

// -------------------- SERVICE WORKER PARA OFFLINE --------------------
if("serviceWorker" in navigator){
    window.addEventListener("load", ()=>{
        navigator.serviceWorker.register("/service-worker.js")
        .then(()=>console.log("Service Worker registrado"))
        .catch(()=>console.log("Service Worker falló"));
    });
}