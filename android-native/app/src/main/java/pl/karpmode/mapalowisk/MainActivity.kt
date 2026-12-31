package pl.karpmode.mapalowisk

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.android.gms.maps.CameraUpdateFactory
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.android.gms.maps.model.BitmapDescriptorFactory
import com.google.android.gms.maps.model.CameraPosition
import com.google.android.gms.maps.model.LatLng
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import com.google.maps.android.compose.GoogleMap
import com.google.maps.android.compose.MapProperties
import com.google.maps.android.compose.MapType
import com.google.maps.android.compose.MapUiSettings
import com.google.maps.android.compose.Marker
import com.google.maps.android.compose.MarkerState
import com.google.maps.android.compose.rememberCameraPositionState
import kotlinx.coroutines.launch
import kotlinx.serialization.decodeFromString
import android.util.Base64
import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.ui.graphics.asImageBitmap
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

private val Lake = Color(0xFF0F7779)
private val Ink = Color(0xFF132D3B)
private val Muted = Color(0xFF64747D)
private val Page = Color(0xFFF3F7F7)
private val Orange = Color(0xFFE58B35)
private val Blue = Color(0xFF4B7ED1)
private val Red = Color(0xFFD6534F)
private val Green = Color(0xFF168B8D)

class MainActivity : ComponentActivity() {
    private lateinit var repository: AppRepository

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        repository = AppRepository(applicationContext)
        val firebaseReady = runCatching { FirebaseApp.initializeApp(this) != null }.getOrDefault(false)
        setContent {
            MaterialTheme {
                Surface(color = Page) { MapLowiskApp(repository, firebaseReady) }
            }
        }
    }
}

@Composable
private fun MapLowiskApp(repository: AppRepository, firebaseReady: Boolean) {
    if (!firebaseReady) {
        FirebaseSetupScreen()
        return
    }
    val auth = remember { FirebaseAuth.getInstance() }
    var user by remember { mutableStateOf(auth.currentUser) }
    DisposableEffect(auth) {
        val listener = FirebaseAuth.AuthStateListener { user = it.currentUser }
        auth.addAuthStateListener(listener)
        onDispose { auth.removeAuthStateListener(listener) }
    }
    val signedIn = user
    if (signedIn == null) {
        AuthScreen(auth)
        return
    }
    val syncer = remember(signedIn.uid) { CloudSync(repository, signedIn.uid) }
    var syncMessage by remember(signedIn.uid) { mutableStateOf("Łączenie z chmurą…") }
    var syncReady by remember(signedIn.uid) { mutableStateOf(false) }
    DisposableEffect(syncer) {
        syncer.start { success, message ->
            syncMessage = message
            syncReady = success
        }
        onDispose { syncer.stop() }
    }
    if (syncReady) {
        AuthenticatedMapLowiskApp(repository, signedIn.email.orEmpty()) { auth.signOut() }
    } else {
        SyncLoadingScreen(syncMessage) { auth.signOut() }
    }
}

@Composable
private fun FirebaseSetupScreen() {
    Column(Modifier.fillMaxSize().background(Page).padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
        Text("🎣", fontSize = 42.sp)
        Spacer(Modifier.height(12.dp))
        Text("Dokończ konfigurację Firebase", color = Ink, fontSize = 22.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(8.dp))
        Text("Dodaj plik google-services.json do folderu android-native/app, włącz logowanie e-mailem i hasłem oraz utwórz bazę Firestore.", color = Muted, fontSize = 14.sp)
    }
}

@Composable
private fun AuthScreen(auth: FirebaseAuth) {
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    fun perform(action: () -> com.google.android.gms.tasks.Task<*>) {
        if (email.isBlank()) { message = "Wpisz adres e-mail."; return }
        if (password.length < 6) { message = "Hasło musi mieć co najmniej 6 znaków."; return }
        busy = true
        message = ""
        action().addOnCompleteListener { task ->
            busy = false
            if (!task.isSuccessful) {
                message = when ((task.exception as? com.google.firebase.auth.FirebaseAuthException)?.errorCode) {
                    "ERROR_INVALID_EMAIL" -> "Sprawdź poprawność adresu e-mail."
                    "ERROR_EMAIL_ALREADY_IN_USE" -> "Konto z tym adresem już istnieje."
                    "ERROR_WEAK_PASSWORD" -> "Wybierz mocniejsze hasło."
                    "ERROR_USER_NOT_FOUND", "ERROR_WRONG_PASSWORD", "ERROR_INVALID_CREDENTIAL" -> "E-mail lub hasło są nieprawidłowe."
                    else -> task.exception?.localizedMessage ?: "Nie udało się zalogować."
                }
            }
        }
    }
    Column(Modifier.fillMaxSize().background(Page).padding(22.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
        Card(colors = CardDefaults.cardColors(containerColor = Color.White), shape = RoundedCornerShape(20.dp)) {
            Column(Modifier.fillMaxWidth().padding(22.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("🎣 Mapa Łowisk", color = Ink, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                Text("Zaloguj się, aby synchronizować łowiska, pinezki i wyprawy między telefonem, tabletem i komputerem.", color = Muted, fontSize = 13.sp)
                OutlinedTextField(email, { email = it }, label = { Text("E-mail") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(password, { password = it }, label = { Text("Hasło") }, singleLine = true, visualTransformation = PasswordVisualTransformation(), modifier = Modifier.fillMaxWidth())
                if (message.isNotBlank()) Text(message, color = Red, fontSize = 12.sp)
                Button(enabled = !busy, onClick = { perform { auth.signInWithEmailAndPassword(email.trim(), password) } }, modifier = Modifier.fillMaxWidth()) { Text(if (busy) "Chwila…" else "Zaloguj się") }
                OutlinedButton(enabled = !busy, onClick = { perform { auth.createUserWithEmailAndPassword(email.trim(), password) } }, modifier = Modifier.fillMaxWidth()) { Text("Utwórz konto") }
                TextButton(enabled = !busy && email.isNotBlank(), onClick = {
                    busy = true
                    auth.sendPasswordResetEmail(email.trim()).addOnCompleteListener { task ->
                        busy = false
                        message = if (task.isSuccessful) "Wysłaliśmy link do zmiany hasła." else task.exception?.localizedMessage ?: "Nie udało się wysłać wiadomości."
                    }
                }, modifier = Modifier.align(Alignment.CenterHorizontally)) { Text("Nie pamiętam hasła") }
                Text("Hasło obsługuje Firebase Authentication i nie jest zapisywane przez aplikację.", color = Muted, fontSize = 11.sp)
            }
        }
    }
}

@Composable
private fun SyncLoadingScreen(message: String, onSignOut: () -> Unit) {
    Column(Modifier.fillMaxSize().background(Page).padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
        Text("Mapa Łowisk", color = Ink, fontSize = 22.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(9.dp))
        Text(message, color = Muted, fontSize = 13.sp)
        Spacer(Modifier.height(12.dp))
        TextButton(onClick = onSignOut) { Text("Wyloguj") }
    }
}

@Composable
private fun AuthenticatedMapLowiskApp(repository: AppRepository, accountEmail: String, onSignOut: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val data = repository.data
    var page by remember { mutableStateOf(0) }
    var selectedFisheryId by remember { mutableStateOf<String?>(null) }
    var placementMode by remember { mutableStateOf<String?>(null) }
    var mapType by remember { mutableStateOf(MapType.NORMAL) }
    var fisheryToEdit by remember { mutableStateOf<Fishery?>(null) }
    var fisheryPosition by remember { mutableStateOf<LatLng?>(null) }
    var showFisheryEditor by remember { mutableStateOf(false) }
    var pinToEdit by remember { mutableStateOf<Pin?>(null) }
    var pinPosition by remember { mutableStateOf<LatLng?>(null) }
    var showPinEditor by remember { mutableStateOf(false) }
    var showTripEditor by remember { mutableStateOf(false) }
    var tripToEdit by remember { mutableStateOf<Trip?>(null) }
    var catchTripId by remember { mutableStateOf<String?>(null) }
    var pendingCatchPhoto by remember { mutableStateOf("") }
    var pendingGpsAction by remember { mutableStateOf<String?>(null) }
    var statusMessage by remember { mutableStateOf("") }
    val camera = rememberCameraPositionState {
        position = CameraPosition.fromLatLngZoom(LatLng(51.14, 23.47), 8f)
    }

    val exportLauncher = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        if (uri != null) {
            runCatching {
                context.contentResolver.openOutputStream(uri)?.bufferedWriter(Charsets.UTF_8)?.use { it.write(repository.exportJson()) }
                    ?: error("Nie udało się utworzyć pliku.")
            }.onSuccess { statusMessage = "Zapisano kopię danych." }
                .onFailure { statusMessage = "Nie udało się zapisać kopii: ${it.localizedMessage}" }
        }
    }
    val importLauncher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            runCatching { context.contentResolver.openInputStream(uri)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: error("Nie udało się odczytać pliku.") }
                .onSuccess { raw ->
                    runCatching {
                        if (raw.trimStart().startsWith("[")) {
                            val pins = AppJson.format.decodeFromString<List<Pin>>(raw)
                            repository.replace(repository.data.copy(pins = pins))
                        } else {
                            val backup = AppJson.format.decodeFromString<Backup>(raw)
                            require(backup.fisheries.all { it.name.isNotBlank() }) { "Kopia zawiera nieprawidłowe łowisko." }
                            require(backup.pins.all { it.name.isNotBlank() && it.lat in -90.0..90.0 && it.lng in -180.0..180.0 }) { "Kopia zawiera nieprawidłową pinezkę." }
                            repository.replace(AppData(backup.fisheries, backup.pins, backup.trips))
                        }
                    }.onSuccess { statusMessage = "Wczytano kopię danych." }
                        .onFailure { statusMessage = "Nie udało się wczytać kopii: ${it.localizedMessage}" }
                }.onFailure { statusMessage = "Nie udało się odczytać pliku: ${it.localizedMessage}" }
        }
    }
    val photoLauncher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            runCatching {
                val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: error("Nie udało się odczytać zdjęcia.")
                val mime = context.contentResolver.getType(uri) ?: "image/jpeg"
                pendingCatchPhoto = "data:$mime;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
            }.onFailure { statusMessage = "Nie udało się dodać zdjęcia: ${it.localizedMessage}" }
        }
    }
    val handleGpsResult: (String?, LatLng?) -> Unit = { action, position ->
        if (position == null) {
            statusMessage = "Nie udało się odczytać GPS. Włącz lokalizację i spróbuj ponownie."
        } else if (action == "pin") {
            pinToEdit = null
            pinPosition = position
            showPinEditor = true
            scope.launch { camera.animate(CameraUpdateFactory.newLatLngZoom(position, 17f)) }
            statusMessage = "Punkt pobrany z GPS. Uzupełnij dane pinezki."
        } else {
            scope.launch { camera.animate(CameraUpdateFactory.newLatLngZoom(position, 16f)) }
            statusMessage = "Wyśrodkowano mapę na Twojej lokalizacji."
        }
        pendingGpsAction = null
    }
    val locationPermissionLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { permissions ->
        val locationAllowed = permissions[Manifest.permission.ACCESS_FINE_LOCATION] == true || permissions[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        if (locationAllowed) {
            getCurrentDeviceLocation(context) { position -> handleGpsResult(pendingGpsAction, position) }
        } else {
            pendingGpsAction = null
            statusMessage = "Aplikacji nie udzielono dostępu do lokalizacji."
        }
    }
    fun requestGps(action: String) {
        pendingGpsAction = action
        statusMessage = "Pobieram pozycję z GPS telefonu…"
        val hasFine = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        val hasCoarse = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
        if (hasFine || hasCoarse) {
            getCurrentDeviceLocation(context) { position -> handleGpsResult(action, position) }
        } else {
            locationPermissionLauncher.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION))
        }
    }

    LaunchedEffect(statusMessage) {
        if (statusMessage.isNotBlank()) {
            kotlinx.coroutines.delay(3600)
            statusMessage = ""
        }
    }

    Scaffold(
        contentWindowInsets = WindowInsets.navigationBars,
        topBar = {
            Row(
                Modifier.fillMaxWidth().windowInsetsPadding(WindowInsets.statusBars).background(Color.White).padding(horizontal = 16.dp, vertical = 11.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(Modifier.size(38.dp).background(Lake, CircleShape), contentAlignment = Alignment.Center) {
                    Text("🎣", fontSize = 19.sp)
                }
                Spacer(Modifier.width(10.dp))
                Column(Modifier.weight(1f)) {
                    Text("Mapa Łowisk", color = Ink, fontWeight = FontWeight.Bold, fontSize = 18.sp)
                    Text("Twoje miejsca i wyprawy", color = Muted, fontSize = 11.sp)
                }
                var menuOpen by remember { mutableStateOf(false) }
                Box {
                    TextButton(onClick = { menuOpen = true }) { Text("⋮", fontSize = 25.sp, color = Ink) }
                    DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                        DropdownMenuItem(text = { Text(accountEmail) }, enabled = false, onClick = {})
                        DropdownMenuItem(text = { Text("Zapisz kopię danych") }, onClick = {
                            menuOpen = false
                            exportLauncher.launch("moja-mapa-lowisk-${today()}.json")
                        })
                        DropdownMenuItem(text = { Text("Wczytaj kopię danych") }, onClick = {
                            menuOpen = false
                            importLauncher.launch(arrayOf("application/json", "text/json", "*/*"))
                        })
                        DropdownMenuItem(text = { Text("Wyloguj") }, onClick = { menuOpen = false; onSignOut() })
                    }
                }
            }
        },
        bottomBar = {
            NavigationBar(containerColor = Color.White) {
                NavigationBarItem(selected = page == 0, onClick = { page = 0 }, icon = { Text("⌖", fontSize = 21.sp) }, label = { Text("Mapa") })
                NavigationBarItem(selected = page == 1, onClick = { page = 1 }, icon = { Text("▤", fontSize = 19.sp) }, label = { Text("Wyprawy") })
            }
        },
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding)) {
            if (page == 0) {
                val mapContent: @Composable (Modifier) -> Unit = { modifier ->
                    MapCanvas(
                        modifier = modifier,
                        data = data,
                        selectedFisheryId = selectedFisheryId,
                        mapType = mapType,
                        camera = camera,
                        placementMode = placementMode,
                        onMapType = { mapType = it },
                        onLocateTap = { requestGps("center") },
                        onMapTap = { point ->
                            when {
                                placementMode == "pin" -> {
                                    pinToEdit = null
                                    pinPosition = point
                                    showPinEditor = true
                                    placementMode = null
                                }
                                placementMode?.startsWith("fishery:") == true -> {
                                    val id = placementMode!!.removePrefix("fishery:")
                                    if (id == "new") {
                                        fisheryToEdit = null
                                        fisheryPosition = point
                                        showFisheryEditor = true
                                    } else {
                                        val existing = data.fisheries.find { it.id == id }
                                        if (existing != null) repository.update { old -> old.copy(fisheries = old.fisheries.map { if (it.id == id) it.copy(lat = point.latitude, lng = point.longitude, updatedAt = nowIso()) else it }) }
                                        selectedFisheryId = id
                                        statusMessage = "Ustawiono punkt łowiska."
                                    }
                                    placementMode = null
                                }
                            }
                        },
                        onPinTap = { pin -> pinToEdit = pin; pinPosition = LatLng(pin.lat, pin.lng); showPinEditor = true },
                        onFisheryTap = { fishery ->
                            selectedFisheryId = fishery.id
                            fisheryToEdit = fishery
                            fisheryPosition = fishery.lat?.let { lat -> fishery.lng?.let { lng -> LatLng(lat, lng) } }
                            showFisheryEditor = true
                        },
                    )
                }
                val panel: @Composable (Modifier) -> Unit = { modifier ->
                    MapPanel(
                        modifier = modifier,
                        data = data,
                        selectedFisheryId = selectedFisheryId,
                        onSelectFishery = { id ->
                            selectedFisheryId = id
                            val fishery = data.fisheries.find { it.id == id }
                            if (fishery?.lat != null && fishery.lng != null) scope.launch { camera.animate(CameraUpdateFactory.newLatLngZoom(LatLng(fishery.lat, fishery.lng), 13f)) }
                        },
                        onAddPin = { requestGps("pin") },
                        onManualAddPin = { placementMode = "pin"; statusMessage = "Dotknij mapy, aby ręcznie wskazać pinezkę." },
                        onAddFishery = { fisheryToEdit = null; fisheryPosition = null; showFisheryEditor = true },
                        onPlaceFishery = { id -> placementMode = "fishery:$id"; statusMessage = "Dotknij mapy, aby wskazać łowisko." },
                        onEditPin = { pinToEdit = it; pinPosition = LatLng(it.lat, it.lng); showPinEditor = true },
                        onNavigate = { lat, lng ->
                            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/maps/dir/?api=1&destination=$lat,$lng")))
                        },
                    )
                }
                BoxWithConstraints(Modifier.fillMaxSize()) {
                    if (maxWidth >= 760.dp) {
                        Row(Modifier.fillMaxSize()) {
                            mapContent(Modifier.weight(1.45f).fillMaxSize())
                            panel(Modifier.weight(1f).fillMaxSize())
                        }
                    } else {
                        Column(Modifier.fillMaxSize()) {
                            mapContent(Modifier.weight(1.05f).fillMaxWidth())
                            panel(Modifier.weight(0.95f).fillMaxWidth())
                        }
                    }
                }
            } else {
                JournalScreen(
                    modifier = Modifier.fillMaxSize(), data = data,
                    onAddTrip = { tripToEdit = null; showTripEditor = true },
                    onEditTrip = { tripToEdit = it; showTripEditor = true },
                    onAddCatch = { pendingCatchPhoto = ""; catchTripId = it },
                    onDeleteTrip = { id -> repository.update { old -> old.copy(trips = old.trips.filterNot { it.id == id }) } },
                )
            }
            if (statusMessage.isNotBlank()) {
                Surface(Modifier.align(Alignment.BottomCenter).padding(14.dp), shape = RoundedCornerShape(14.dp), color = Ink, shadowElevation = 6.dp) {
                    Text(statusMessage, Modifier.padding(horizontal = 16.dp, vertical = 12.dp), color = Color.White, fontSize = 13.sp)
                }
            }
        }
    }

    if (showFisheryEditor) {
        FisheryEditor(
            fishery = fisheryToEdit, position = fisheryPosition,
            onDismiss = { showFisheryEditor = false },
            onDelete = { fishery ->
                repository.update { old -> old.copy(fisheries = old.fisheries.filterNot { it.id == fishery.id }, pins = old.pins.map { if (it.fisheryId == fishery.id) it.copy(fisheryId = null) else it }, trips = old.trips.map { if (it.fisheryId == fishery.id) it.copy(fisheryId = null) else it }) }
                if (selectedFisheryId == fishery.id) selectedFisheryId = null
                showFisheryEditor = false
            },
            onSave = { updated ->
                repository.update { old ->
                    val exists = old.fisheries.any { it.id == updated.id }
                    old.copy(fisheries = if (exists) old.fisheries.map { if (it.id == updated.id) updated else it } else old.fisheries + updated)
                }
                selectedFisheryId = updated.id
                showFisheryEditor = false
            },
        )
    }
    if (showPinEditor) {
        PinEditor(
            pin = pinToEdit, position = pinPosition, fisheries = data.fisheries,
            selectedFisheryId = selectedFisheryId,
            onDismiss = { showPinEditor = false },
            onDelete = { pin -> repository.update { old -> old.copy(pins = old.pins.filterNot { it.id == pin.id }) }; showPinEditor = false },
            onSave = { updated ->
                repository.update { old ->
                    val exists = old.pins.any { it.id == updated.id }
                    old.copy(pins = if (exists) old.pins.map { if (it.id == updated.id) updated else it } else old.pins + updated)
                }
                showPinEditor = false
            },
        )
    }
    if (showTripEditor) {
        TripEditor(
            trip = tripToEdit, fisheries = data.fisheries,
            onDismiss = { showTripEditor = false },
            onSave = { trip ->
                repository.update { old ->
                    val exists = old.trips.any { it.id == trip.id }
                    old.copy(trips = if (exists) old.trips.map { if (it.id == trip.id) trip else it } else old.trips + trip)
                }
                showTripEditor = false
            },
        )
    }
    if (catchTripId != null) {
        CatchEditor(photo = pendingCatchPhoto, onPickPhoto = { photoLauncher.launch(arrayOf("image/*")) }, onRemovePhoto = { pendingCatchPhoto = "" }, onDismiss = { catchTripId = null }, onSave = { record ->
            repository.update { old -> old.copy(trips = old.trips.map { trip -> if (trip.id == catchTripId) trip.copy(catches = trip.catches + record, updatedAt = nowIso()) else trip }) }
            catchTripId = null
        })
    }
}

@Composable
private fun MapCanvas(
    modifier: Modifier,
    data: AppData,
    selectedFisheryId: String?,
    mapType: MapType,
    camera: com.google.maps.android.compose.CameraPositionState,
    placementMode: String?,
    onMapType: (MapType) -> Unit,
    onLocateTap: () -> Unit,
    onMapTap: (LatLng) -> Unit,
    onPinTap: (Pin) -> Unit,
    onFisheryTap: (Fishery) -> Unit,
) {
    Box(modifier.background(Color(0xFFDCE7E5))) {
        GoogleMap(
            modifier = Modifier.fillMaxSize(),
            cameraPositionState = camera,
            properties = MapProperties(mapType = mapType),
            uiSettings = MapUiSettings(zoomControlsEnabled = false, compassEnabled = true, mapToolbarEnabled = false),
            onMapClick = onMapTap,
        ) {
            data.fisheries.filter { it.lat != null && it.lng != null && (selectedFisheryId == null || it.id == selectedFisheryId) }.forEach { fishery ->
                Marker(
                    state = MarkerState(LatLng(fishery.lat!!, fishery.lng!!)), title = fishery.name,
                    snippet = fishery.category, icon = BitmapDescriptorFactory.defaultMarker(BitmapDescriptorFactory.HUE_AZURE),
                    onClick = { onFisheryTap(fishery); true },
                )
            }
            data.pins.filter { selectedFisheryId == null || it.fisheryId == selectedFisheryId }.forEach { pin ->
                val hue = when (pin.type) { "drop" -> BitmapDescriptorFactory.HUE_ORANGE; "access" -> BitmapDescriptorFactory.HUE_BLUE; "hazard" -> BitmapDescriptorFactory.HUE_RED; else -> BitmapDescriptorFactory.HUE_GREEN }
                Marker(
                    state = MarkerState(LatLng(pin.lat, pin.lng)), title = pin.name,
                    snippet = pinTypeName(pin.type), icon = BitmapDescriptorFactory.defaultMarker(hue),
                    onClick = { onPinTap(pin); true },
                )
            }
        }
        Row(Modifier.align(Alignment.TopStart).padding(12.dp), horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            MapTypeButton("Mapa", mapType == MapType.NORMAL) { onMapType(MapType.NORMAL) }
            MapTypeButton("Satelita", mapType == MapType.SATELLITE) { onMapType(MapType.SATELLITE) }
            MapTypeButton("GPS", false, onLocateTap)
        }
        if (placementMode != null) {
            Surface(Modifier.align(Alignment.BottomCenter).padding(12.dp), color = Ink, shape = RoundedCornerShape(14.dp), shadowElevation = 4.dp) {
                Text(if (placementMode == "pin") "Dotknij mapy, aby postawić pinezkę" else "Dotknij mapy, aby ustawić łowisko", Modifier.padding(horizontal = 14.dp, vertical = 11.dp), color = Color.White, fontSize = 13.sp)
            }
        }
    }
}

@Composable
private fun MapTypeButton(label: String, selected: Boolean, onClick: () -> Unit) {
    Surface(onClick = onClick, color = if (selected) Ink else Color.White, shape = RoundedCornerShape(12.dp), shadowElevation = 3.dp) {
        Text(label, Modifier.padding(horizontal = 13.dp, vertical = 9.dp), color = if (selected) Color.White else Ink, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun MapPanel(
    modifier: Modifier, data: AppData, selectedFisheryId: String?, onSelectFishery: (String?) -> Unit,
    onAddPin: () -> Unit, onManualAddPin: () -> Unit, onAddFishery: () -> Unit, onPlaceFishery: (String) -> Unit,
    onEditPin: (Pin) -> Unit, onNavigate: (Double, Double) -> Unit,
) {
    var tab by remember { mutableStateOf(0) }
    Column(modifier.background(Page).padding(horizontal = 12.dp, vertical = 9.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Łowisko", color = Muted, fontSize = 12.sp)
            Spacer(Modifier.width(8.dp))
            ChoiceDropdown(
                label = "Wszystkie łowiska",
                value = selectedFisheryId?.let { id -> data.fisheries.find { it.id == id }?.name } ?: "Wszystkie łowiska",
                options = listOf(null to "Wszystkie łowiska") + data.fisheries.sortedBy { it.name }.map { it.id to it.name },
                onSelect = onSelectFishery,
                modifier = Modifier.weight(1f),
            )
        }
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = onAddPin, modifier = Modifier.weight(1f)) { Text("＋ Pinezka z GPS") }
            OutlinedButton(onClick = onAddFishery, modifier = Modifier.weight(1f)) { Text("＋ Łowisko") }
        }
        TextButton(onClick = onManualAddPin, modifier = Modifier.fillMaxWidth()) { Text("Wskaż pinezkę ręcznie na mapie", fontSize = 11.sp) }
        Spacer(Modifier.height(7.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            PanelTab("Łowiska ${data.fisheries.size}", tab == 0) { tab = 0 }
            PanelTab("Pinezki ${data.pins.size}", tab == 1) { tab = 1 }
        }
        HorizontalDivider(Modifier.padding(top = 5.dp), color = Color(0xFFD8E1E2))
        if (tab == 0) {
            LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(5.dp), contentPadding = androidx.compose.foundation.layout.PaddingValues(vertical = 7.dp)) {
                val shown = data.fisheries.filter { selectedFisheryId == null || it.id == selectedFisheryId }.sortedBy { it.name }
                items(shown, key = { it.id }) { fishery ->
                    FisheryRow(fishery, onSelect = { onSelectFishery(fishery.id) }, onPlace = { onPlaceFishery(fishery.id) })
                }
            }
        } else {
            LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(5.dp), contentPadding = androidx.compose.foundation.layout.PaddingValues(vertical = 7.dp)) {
                val shown = data.pins.filter { selectedFisheryId == null || it.fisheryId == selectedFisheryId }.sortedByDescending { it.updatedAt }
                items(shown, key = { it.id }) { pin ->
                    PinRow(pin, data.fisheries.find { it.id == pin.fisheryId }?.name, onClick = { onEditPin(pin) }, onNavigate = { onNavigate(pin.lat, pin.lng) })
                }
                if (shown.isEmpty()) item { EmptyCard("Brak pinezek", "Dodaj miejscówkę, wywózkę lub dojazd.") }
            }
        }
    }
}

@Composable
private fun PanelTab(label: String, selected: Boolean, onClick: () -> Unit) {
    Surface(onClick = onClick, color = if (selected) Lake else Color.White, shape = RoundedCornerShape(999.dp)) {
        Text(label, Modifier.padding(horizontal = 12.dp, vertical = 7.dp), color = if (selected) Color.White else Ink, fontSize = 12.sp, fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun FisheryRow(fishery: Fishery, onSelect: () -> Unit, onPlace: () -> Unit) {
    Card(colors = CardDefaults.cardColors(containerColor = Color.White), shape = RoundedCornerShape(13.dp)) {
        Row(Modifier.fillMaxWidth().clickable(onClick = onSelect).padding(horizontal = 12.dp, vertical = 9.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(31.dp).background(Color(0xFFE7F2F1), CircleShape), contentAlignment = Alignment.Center) { Text("🌊", fontSize = 15.sp) }
            Spacer(Modifier.width(9.dp))
            Column(Modifier.weight(1f)) {
                Text(fishery.name, color = Ink, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, maxLines = 1)
                Text(listOfNotNull(fishery.category.takeIf { it.isNotBlank() }, if (fishery.lat == null) "punkt nieustawiony" else "punkt zapisany").joinToString(" · "), color = Muted, fontSize = 11.sp)
            }
            TextButton(onClick = onPlace) { Text(if (fishery.lat == null) "Ustaw" else "Zmień", fontSize = 12.sp) }
        }
    }
}

@Composable
private fun PinRow(pin: Pin, fisheryName: String?, onClick: () -> Unit, onNavigate: () -> Unit) {
    Card(colors = CardDefaults.cardColors(containerColor = Color.White), shape = RoundedCornerShape(13.dp)) {
        Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 12.dp, vertical = 9.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(31.dp).background(pinColor(pin.type).copy(alpha = 0.13f), CircleShape), contentAlignment = Alignment.Center) { Text(pinGlyph(pin.type), fontSize = 15.sp) }
            Spacer(Modifier.width(9.dp))
            Column(Modifier.weight(1f)) {
                Text(pin.name, color = Ink, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, maxLines = 1)
                Text(listOfNotNull(pinTypeName(pin.type), fisheryName).joinToString(" · "), color = Muted, fontSize = 11.sp, maxLines = 1)
            }
            TextButton(onClick = onNavigate) { Text("Nawiguj", fontSize = 11.sp) }
        }
    }
}

@Composable
private fun JournalScreen(
    modifier: Modifier, data: AppData, onAddTrip: () -> Unit, onEditTrip: (Trip) -> Unit,
    onAddCatch: (String) -> Unit, onDeleteTrip: (String) -> Unit,
) {
    var expandedId by remember { mutableStateOf<String?>(null) }
    val catches = data.trips.flatMap { it.catches }
    val stats = catches.filter { it.bait.isNotBlank() }.groupBy { it.bait.trim() }
        .mapValues { (_, rows) -> rows.size to rows.sumOf { it.weight ?: 0.0 } }
        .toList().sortedByDescending { it.second.first }
    Column(modifier.background(Page).padding(horizontal = 15.dp, vertical = 12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("Dziennik wypraw", color = Ink, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                Text("${data.trips.size} wypraw · ${catches.size} ryb", color = Muted, fontSize = 12.sp)
            }
            Button(onClick = onAddTrip) { Text("＋ Wyprawa") }
        }
        if (stats.isNotEmpty()) {
            Spacer(Modifier.height(12.dp))
            Card(colors = CardDefaults.cardColors(containerColor = Color.White), shape = RoundedCornerShape(16.dp)) {
                Column(Modifier.fillMaxWidth().padding(13.dp)) {
                    Text("Skuteczność przynęt", color = Ink, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(6.dp))
                    val maxCount = stats.maxOf { it.second.first }.coerceAtLeast(1)
                    stats.take(5).forEach { (bait, measure) ->
                        Row(Modifier.fillMaxWidth().padding(vertical = 3.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text(bait, Modifier.weight(1f), color = Ink, fontSize = 12.sp, maxLines = 1)
                            Text("${measure.first} ryb", color = Muted, fontSize = 11.sp)
                            Spacer(Modifier.width(9.dp))
                            Text(String.format(Locale.forLanguageTag("pl-PL"), "%.1f kg", measure.second), color = Lake, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                        androidx.compose.material3.LinearProgressIndicator(progress = { measure.first.toFloat() / maxCount }, modifier = Modifier.fillMaxWidth().height(4.dp), color = Lake, trackColor = Color(0xFFE3EBEA))
                    }
                }
            }
        }
        Spacer(Modifier.height(10.dp))
        if (data.trips.isEmpty()) {
            EmptyCard("Nie ma jeszcze wypraw", "Dodaj pierwszą wyprawę, a potem zapisuj złowione ryby i przynęty.")
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp), contentPadding = androidx.compose.foundation.layout.PaddingValues(bottom = 16.dp)) {
                items(data.trips.sortedByDescending { it.date }, key = { it.id }) { trip ->
                    val fisheryName = data.fisheries.find { it.id == trip.fisheryId }?.name ?: "Bez wybranego łowiska"
                    Card(colors = CardDefaults.cardColors(containerColor = Color.White), shape = RoundedCornerShape(15.dp)) {
                        Column(Modifier.fillMaxWidth().padding(13.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f).clickable { expandedId = if (expandedId == trip.id) null else trip.id }) {
                                    Text(formatDate(trip.date), color = Ink, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                                    Text(fisheryName, color = Muted, fontSize = 12.sp)
                                }
                                Text("${trip.catches.size} ryb", color = Lake, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                                TextButton(onClick = { onEditTrip(trip) }) { Text("Edytuj", fontSize = 12.sp) }
                            }
                            if (trip.conditions.isNotBlank()) Text(trip.conditions, color = Muted, fontSize = 12.sp)
                            if (expandedId == trip.id) {
                                if (trip.note.isNotBlank()) Text(trip.note, Modifier.padding(top = 7.dp), color = Ink, fontSize = 12.sp)
                                trip.catches.forEach { fish ->
                                    HorizontalDivider(Modifier.padding(vertical = 6.dp), color = Color(0xFFE6ECEC))
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Text("🐟 ${fish.species}", Modifier.weight(1f), color = Ink, fontSize = 13.sp)
                                        Text(listOfNotNull(fish.weight?.let { String.format(Locale.forLanguageTag("pl-PL"), "%.2f kg", it) }, fish.length?.let { "${it.toInt()} cm" }).joinToString(" · "), color = Muted, fontSize = 11.sp)
                                    }
                                    if (fish.bait.isNotBlank()) Text("Przynęta: ${fish.bait}", color = Muted, fontSize = 11.sp)
                                    CatchPhoto(fish.photo)
                                }
                                Row {
                                    TextButton(onClick = { onAddCatch(trip.id) }) { Text("＋ Dodaj rybę") }
                                    TextButton(onClick = { onDeleteTrip(trip.id) }) { Text("Usuń wyprawę", color = Red) }
                                }
                            } else {
                                TextButton(onClick = { expandedId = trip.id }) { Text("Szczegóły i ryby") }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun FisheryEditor(fishery: Fishery?, position: LatLng?, onDismiss: () -> Unit, onDelete: (Fishery) -> Unit, onSave: (Fishery) -> Unit) {
    var name by remember(fishery?.id) { mutableStateOf(fishery?.name ?: "") }
    var category by remember(fishery?.id) { mutableStateOf(fishery?.category ?: "") }
    var note by remember(fishery?.id) { mutableStateOf(fishery?.note ?: "") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (fishery == null) "Dodaj łowisko" else "Edytuj łowisko") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                OutlinedTextField(name, { name = it }, label = { Text("Nazwa łowiska") }, singleLine = true)
                OutlinedTextField(category, { category = it }, label = { Text("Typ wody") }, singleLine = true)
                OutlinedTextField(note, { note = it }, label = { Text("Notatka") }, minLines = 2)
                val lat = position?.latitude ?: fishery?.lat
                val lng = position?.longitude ?: fishery?.lng
                if (lat != null && lng != null) Text(String.format(Locale.US, "Punkt: %.5f, %.5f", lat, lng), color = Muted, fontSize = 11.sp)
                else Text("Po zapisaniu wybierz „Ustaw” na liście, aby wskazać punkt na mapie.", color = Muted, fontSize = 11.sp)
            }
        },
        confirmButton = {
            Button(enabled = name.isNotBlank(), onClick = {
                onSave((fishery ?: Fishery(name = name.trim())).copy(name = name.trim(), category = category.trim(), note = note.trim(), lat = position?.latitude ?: fishery?.lat, lng = position?.longitude ?: fishery?.lng, updatedAt = nowIso()))
            }) { Text("Zapisz") }
        },
        dismissButton = {
            Row {
                if (fishery != null) TextButton(onClick = { onDelete(fishery) }) { Text("Usuń", color = Red) }
                TextButton(onClick = onDismiss) { Text("Anuluj") }
            }
        },
    )
}

@Composable
private fun PinEditor(
    pin: Pin?, position: LatLng?, fisheries: List<Fishery>, selectedFisheryId: String?,
    onDismiss: () -> Unit, onDelete: (Pin) -> Unit, onSave: (Pin) -> Unit,
) {
    var name by remember(pin?.id) { mutableStateOf(pin?.name ?: "") }
    var type by remember(pin?.id) { mutableStateOf(pin?.type ?: "spot") }
    var depth by remember(pin?.id) { mutableStateOf(pin?.depth ?: "") }
    var bait by remember(pin?.id) { mutableStateOf(pin?.bait ?: "") }
    var note by remember(pin?.id) { mutableStateOf(pin?.note ?: "") }
    var fisheryId by remember(pin?.id) { mutableStateOf(pin?.fisheryId ?: selectedFisheryId) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (pin == null) "Dodaj pinezkę" else "Edytuj pinezkę") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(name, { name = it }, label = { Text("Nazwa miejsca") }, singleLine = true)
                ChoiceDropdown("Typ", pinTypeName(type), listOf("spot", "drop", "access", "hazard").map { it to pinTypeName(it) }, { type = it ?: "spot" }, Modifier.fillMaxWidth())
                ChoiceDropdown("Łowisko", fisheryId?.let { id -> fisheries.find { it.id == id }?.name } ?: "Bez łowiska", listOf(null to "Bez łowiska") + fisheries.sortedBy { it.name }.map { it.id to it.name }, { fisheryId = it }, Modifier.fillMaxWidth())
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(depth, { depth = it }, label = { Text("Głębokość") }, modifier = Modifier.weight(1f), singleLine = true)
                    OutlinedTextField(bait, { bait = it }, label = { Text("Przynęta") }, modifier = Modifier.weight(1f), singleLine = true)
                }
                OutlinedTextField(note, { note = it }, label = { Text("Notatka") }, minLines = 2)
                val lat = position?.latitude ?: pin?.lat
                val lng = position?.longitude ?: pin?.lng
                if (lat != null && lng != null) Text(String.format(Locale.US, "%.5f, %.5f", lat, lng), color = Muted, fontSize = 11.sp)
            }
        },
        confirmButton = {
            Button(enabled = name.isNotBlank() && (position != null || pin != null), onClick = {
                val base = pin ?: Pin(name = name.trim(), lat = position!!.latitude, lng = position.longitude)
                onSave(base.copy(name = name.trim(), type = type, depth = depth.trim(), bait = bait.trim(), note = note.trim(), fisheryId = fisheryId, lat = position?.latitude ?: base.lat, lng = position?.longitude ?: base.lng, updatedAt = nowIso()))
            }) { Text("Zapisz") }
        },
        dismissButton = {
            Row {
                if (pin != null) TextButton(onClick = { onDelete(pin) }) { Text("Usuń", color = Red) }
                TextButton(onClick = onDismiss) { Text("Anuluj") }
            }
        },
    )
}

@Composable
private fun TripEditor(trip: Trip?, fisheries: List<Fishery>, onDismiss: () -> Unit, onSave: (Trip) -> Unit) {
    var date by remember(trip?.id) { mutableStateOf(trip?.date ?: today()) }
    var fisheryId by remember(trip?.id) { mutableStateOf(trip?.fisheryId) }
    var conditions by remember(trip?.id) { mutableStateOf(trip?.conditions ?: "") }
    var note by remember(trip?.id) { mutableStateOf(trip?.note ?: "") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (trip == null) "Nowa wyprawa" else "Edytuj wyprawę") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                OutlinedTextField(date, { date = it }, label = { Text("Data (RRRR-MM-DD)") }, singleLine = true)
                ChoiceDropdown("Łowisko", fisheryId?.let { id -> fisheries.find { it.id == id }?.name } ?: "Bez wybranego łowiska", listOf(null to "Bez wybranego łowiska") + fisheries.sortedBy { it.name }.map { it.id to it.name }, { fisheryId = it }, Modifier.fillMaxWidth())
                OutlinedTextField(conditions, { conditions = it }, label = { Text("Warunki") }, singleLine = true)
                OutlinedTextField(note, { note = it }, label = { Text("Notatka") }, minLines = 2)
            }
        },
        confirmButton = {
            Button(enabled = date.matches(Regex("\\d{4}-\\d{2}-\\d{2}")), onClick = {
                onSave((trip ?: Trip(date = date)).copy(date = date, fisheryId = fisheryId, conditions = conditions.trim(), note = note.trim(), updatedAt = nowIso()))
            }) { Text("Zapisz") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Anuluj") } },
    )
}

@Composable
private fun CatchEditor(photo: String, onPickPhoto: () -> Unit, onRemovePhoto: () -> Unit, onDismiss: () -> Unit, onSave: (CatchRecord) -> Unit) {
    var species by remember { mutableStateOf("") }
    var weight by remember { mutableStateOf("") }
    var length by remember { mutableStateOf("") }
    var bait by remember { mutableStateOf("") }
    var time by remember { mutableStateOf("") }
    var note by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Dodaj złowioną rybę") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(species, { species = it }, label = { Text("Gatunek") }, singleLine = true)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(weight, { weight = it }, label = { Text("Waga (kg)") }, modifier = Modifier.weight(1f), singleLine = true)
                    OutlinedTextField(length, { length = it }, label = { Text("Długość (cm)") }, modifier = Modifier.weight(1f), singleLine = true)
                }
                OutlinedTextField(bait, { bait = it }, label = { Text("Przynęta") }, singleLine = true)
                OutlinedTextField(time, { time = it }, label = { Text("Godzina") }, singleLine = true)
                OutlinedTextField(note, { note = it }, label = { Text("Notatka") }, minLines = 2)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    OutlinedButton(onClick = onPickPhoto) { Text(if (photo.isBlank()) "Dodaj zdjęcie" else "Zmień zdjęcie") }
                    if (photo.isNotBlank()) TextButton(onClick = onRemovePhoto) { Text("Usuń zdjęcie", fontSize = 11.sp) }
                }
                CatchPhoto(photo)
            }
        },
        confirmButton = { Button(enabled = species.isNotBlank(), onClick = { onSave(CatchRecord(species = species.trim(), weight = weight.replace(',', '.').toDoubleOrNull(), length = length.replace(',', '.').toDoubleOrNull(), bait = bait.trim(), time = time.trim(), note = note.trim(), photo = photo)) }) { Text("Zapisz") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Anuluj") } },
    )
}

@Composable
private fun CatchPhoto(photo: String) {
    if (!photo.startsWith("data:image/")) return
    val bitmap = remember(photo) {
        runCatching { BitmapFactory.decodeByteArray(Base64.decode(photo.substringAfter(','), Base64.DEFAULT), 0, Base64.decode(photo.substringAfter(','), Base64.DEFAULT).size) }.getOrNull()
    }
    bitmap?.let { Image(bitmap = it.asImageBitmap(), contentDescription = "Zdjęcie złowionej ryby", modifier = Modifier.fillMaxWidth().height(150.dp)) }
}

@Composable
private fun ChoiceDropdown(
    label: String, value: String, options: List<Pair<String?, String>>, onSelect: (String?) -> Unit,
    modifier: Modifier = Modifier,
) {
    var expanded by remember { mutableStateOf(false) }
    Box(modifier) {
        OutlinedButton(onClick = { expanded = true }, modifier = Modifier.fillMaxWidth()) {
            Text(value.ifBlank { label }, maxLines = 1, color = Ink)
        }
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            options.forEach { (id, name) ->
                DropdownMenuItem(text = { Text(name) }, onClick = { expanded = false; onSelect(id) })
            }
        }
    }
}

@Composable
private fun EmptyCard(title: String, text: String) {
    Card(colors = CardDefaults.cardColors(containerColor = Color.White), shape = RoundedCornerShape(15.dp)) {
        Column(Modifier.fillMaxWidth().padding(18.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(title, color = Ink, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(4.dp))
            Text(text, color = Muted, fontSize = 12.sp)
        }
    }
}

private fun pinTypeName(type: String) = when (type) {
    "drop" -> "Wywózka zanęty"
    "access" -> "Dojazd / parking"
    "hazard" -> "Przeszkoda"
    else -> "Miejscówka"
}

private fun getCurrentDeviceLocation(context: Context, onResult: (LatLng?) -> Unit) {
    val cancellation = CancellationTokenSource()
    LocationServices.getFusedLocationProviderClient(context)
        .getCurrentLocation(Priority.PRIORITY_HIGH_ACCURACY, cancellation.token)
        .addOnSuccessListener { location ->
            onResult(location?.let { LatLng(it.latitude, it.longitude) })
        }
        .addOnFailureListener {
            onResult(null)
        }
}

private fun pinGlyph(type: String) = when (type) { "drop" -> "🟠"; "access" -> "🚗"; "hazard" -> "⚠️"; else -> "🎣" }
private fun pinColor(type: String) = when (type) { "drop" -> Orange; "access" -> Blue; "hazard" -> Red; else -> Green }
private fun today() = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
private fun nowIso() = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).format(Date())
private fun formatDate(value: String) = runCatching { SimpleDateFormat("dd.MM.yyyy", Locale.forLanguageTag("pl-PL")).format(SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(value)!!) }.getOrDefault(value)
