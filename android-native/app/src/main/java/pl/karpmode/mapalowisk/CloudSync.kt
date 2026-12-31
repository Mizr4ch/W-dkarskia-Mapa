package pl.karpmode.mapalowisk

import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration
import com.google.firebase.firestore.FieldValue
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.encodeToString

class CloudSync(
    private val repository: AppRepository,
    private val userId: String,
) {
    private val firestore = FirebaseFirestore.getInstance()
    private val sections = listOf("fisheries", "pins", "trips")
    private val references = sections.associateWith { section ->
        firestore.collection("users").document(userId).collection("sync").document(section)
    }
    private val listeners = mutableListOf<ListenerRegistration>()
    private var current = repository.data
    private var stopped = false
    private var ready = false

    fun start(onReady: (Boolean, String) -> Unit) {
        val snapshots = mutableMapOf<String, DocumentSnapshot>()
        var received = 0
        var finished = false
        sections.forEach { section ->
            references.getValue(section).get()
                .addOnSuccessListener { snapshot ->
                    if (stopped || finished) return@addOnSuccessListener
                    snapshots[section] = snapshot
                    received += 1
                    if (received == sections.size) {
                        finished = true
                        try {
                            val remote = AppData(
                                fisheries = decodeList(snapshots.getValue("fisheries")),
                                pins = decodeList(snapshots.getValue("pins")),
                                trips = decodeList(snapshots.getValue("trips")),
                            )
                            current = mergeData(repository.data, remote)
                            repository.replaceFromCloud(current)
                            ready = true
                            repository.setOnChange { data ->
                                if (stopped || !ready) return@setOnChange
                                current = data
                                writeAll(data)
                            }
                            writeAll(current)
                            attachListeners()
                            onReady(true, "Synchronizacja włączona")
                        } catch (error: Exception) {
                            onReady(false, "Nie udało się odczytać danych: ${error.localizedMessage ?: "błędny format"}")
                        }
                    }
                }
                .addOnFailureListener { error ->
                    if (stopped || finished) return@addOnFailureListener
                    finished = true
                    onReady(false, "Nie udało się połączyć z chmurą: ${error.localizedMessage ?: "sprawdź reguły Firestore"}")
                }
        }
    }

    private inline fun <reified T> decodeList(snapshot: DocumentSnapshot): List<T> {
        val json = snapshot.getString("json") ?: return emptyList()
        return AppJson.format.decodeFromString(json)
    }

    private fun encode(section: String, data: AppData): String = when (section) {
        "fisheries" -> AppJson.format.encodeToString(data.fisheries)
        "pins" -> AppJson.format.encodeToString(data.pins)
        else -> AppJson.format.encodeToString(data.trips.map { trip ->
            trip.copy(catches = trip.catches.map { fish -> fish.copy(photo = "") })
        })
    }

    private fun writeAll(data: AppData) {
        if (stopped) return
        sections.forEach { section -> writeSection(section, data) }
    }

    private fun writeSection(section: String, data: AppData) {
        if (stopped) return
        references.getValue(section).set(
            mapOf("json" to encode(section, data), "updatedAt" to FieldValue.serverTimestamp()),
        ).addOnFailureListener { /* Firestore listener and status screen report the connection issue. */ }
    }

    private fun attachListeners() {
        sections.forEach { section ->
            listeners += references.getValue(section).addSnapshotListener { snapshot, error ->
                if (stopped || !ready) return@addSnapshotListener
                if (error != null || snapshot == null) return@addSnapshotListener
                try {
                    val next = when (section) {
                        "fisheries" -> current.copy(fisheries = mergeFisheries(current.fisheries, decodeList(snapshot)))
                        "pins" -> current.copy(pins = mergeById(current.pins, decodeList(snapshot), Pin::id, Pin::updatedAt))
                        else -> current.copy(trips = mergeTrips(current.trips, decodeList(snapshot)))
                    }
                    current = next
                    repository.replaceFromCloud(next)
                    if (encode(section, next) != encodeRemote(section, snapshot)) writeSection(section, next)
                } catch (_: Exception) {
                    // Keep the last valid local copy if a cloud record is malformed.
                }
            }
        }
    }

    private fun encodeRemote(section: String, snapshot: DocumentSnapshot): String = snapshot.getString("json") ?: "[]"

    fun stop() {
        stopped = true
        ready = false
        repository.setOnChange(null)
        listeners.forEach { it.remove() }
        listeners.clear()
    }
}

private fun mergeData(local: AppData, remote: AppData) = AppData(
    fisheries = mergeFisheries(local.fisheries, remote.fisheries),
    pins = mergeById(local.pins, remote.pins, Pin::id, Pin::updatedAt),
    trips = mergeTrips(local.trips, remote.trips),
)

private fun mergeFisheries(local: List<Fishery>, remote: List<Fishery>): List<Fishery> {
    val merged = local.associateBy { it.id }.toMutableMap()
    remote.forEach { incoming ->
        val existing = merged[incoming.id]
        if (existing == null) merged[incoming.id] = incoming
        else {
            val newer = if (incoming.updatedAt >= existing.updatedAt) incoming else existing
            val older = if (newer === incoming) existing else incoming
            merged[incoming.id] = newer.copy(lat = newer.lat ?: older.lat, lng = newer.lng ?: older.lng)
        }
    }
    return merged.values.toList()
}

private fun mergeTrips(local: List<Trip>, remote: List<Trip>): List<Trip> {
    val merged = local.associateBy { it.id }.toMutableMap()
    remote.forEach { incoming ->
        val existing = merged[incoming.id]
        if (existing == null) merged[incoming.id] = incoming
        else {
            val newer = if (incoming.updatedAt >= existing.updatedAt) incoming else existing
            val localPhotos = existing.catches.associate { it.id to it.photo }
            merged[incoming.id] = newer.copy(catches = newer.catches.map { fish ->
                if (fish.photo.isNotBlank()) fish else fish.copy(photo = localPhotos[fish.id].orEmpty())
            })
        }
    }
    return merged.values.toList()
}

private fun <T> mergeById(
    local: List<T>, remote: List<T>, id: (T) -> String, updatedAt: (T) -> String,
): List<T> {
    val merged = local.associateBy(id).toMutableMap()
    remote.forEach { incoming ->
        val existing = merged[id(incoming)]
        if (existing == null || updatedAt(incoming) >= updatedAt(existing)) merged[id(incoming)] = incoming
    }
    return merged.values.toList()
}
