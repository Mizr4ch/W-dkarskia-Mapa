package pl.karpmode.mapalowisk

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID
import java.text.Normalizer

@Serializable
data class Fishery(
    val id: String = UUID.randomUUID().toString(),
    val name: String,
    val category: String = "",
    val source: String = "",
    val lat: Double? = null,
    val lng: Double? = null,
    val note: String = "",
    val createdAt: String = modelNow(),
    val updatedAt: String = modelNow(),
)

@Serializable
data class Pin(
    val id: String = UUID.randomUUID().toString(),
    val name: String,
    val type: String = "spot",
    val lat: Double,
    val lng: Double,
    val depth: String = "",
    val bait: String = "",
    val note: String = "",
    val fisheryId: String? = null,
    val createdAt: String = modelNow(),
    val updatedAt: String = modelNow(),
)

@Serializable
data class CatchRecord(
    val id: String = UUID.randomUUID().toString(),
    val species: String,
    val weight: Double? = null,
    val length: Double? = null,
    val bait: String = "",
    val time: String = "",
    val note: String = "",
    val photo: String = "",
    val createdAt: String = modelNow(),
    val updatedAt: String = modelNow(),
)

@Serializable
data class Trip(
    val id: String = UUID.randomUUID().toString(),
    val date: String,
    val fisheryId: String? = null,
    val pinId: String? = null,
    val conditions: String = "",
    val note: String = "",
    val catches: List<CatchRecord> = emptyList(),
    val createdAt: String = modelNow(),
    val updatedAt: String = modelNow(),
)

@Serializable
data class Backup(
    val version: Int = 3,
    val exportedAt: String = modelNow(),
    val fisheries: List<Fishery> = emptyList(),
    val pins: List<Pin> = emptyList(),
    val trips: List<Trip> = emptyList(),
)

data class AppData(
    val fisheries: List<Fishery> = emptyList(),
    val pins: List<Pin> = emptyList(),
    val trips: List<Trip> = emptyList(),
)

object AppJson {
    val format = Json { ignoreUnknownKeys = true; explicitNulls = false }
}

private fun modelNow() = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).format(Date())

class AppRepository(context: Context) {
    private val preferences = context.getSharedPreferences("mapa_lowisk_data", Context.MODE_PRIVATE)
    var data by mutableStateOf(load())
        private set
    private var onChange: ((AppData) -> Unit)? = null

    fun setOnChange(listener: ((AppData) -> Unit)?) { onChange = listener }

    private fun load(): AppData {
        val saved = preferences.getString("backup", null)
        if (saved != null) {
            runCatching {
                val backup = AppJson.format.decodeFromString<Backup>(saved)
                return AppData(backup.fisheries, backup.pins, backup.trips)
            }
        }
        return AppData(fisheries = defaultFisheries())
    }

    fun replace(newData: AppData) {
        data = newData
        persist()
        onChange?.invoke(data)
    }

    fun update(transform: (AppData) -> AppData) {
        data = transform(data)
        persist()
        onChange?.invoke(data)
    }

    fun replaceFromCloud(newData: AppData) {
        data = newData
        persist()
    }

    fun exportJson(): String = AppJson.format.encodeToString(
        Backup(fisheries = data.fisheries, pins = data.pins, trips = data.trips),
    )

    private fun persist() {
        preferences.edit().putString(
            "backup",
            AppJson.format.encodeToString(Backup(fisheries = data.fisheries, pins = data.pins, trips = data.trips)),
        ).apply()
    }
}

private fun defaultFisheries() = listOf(
    "Jezioro Sumin" to "Jezioro", "Jezioro Białe" to "Jezioro", "Jezioro Glinki" to "Jezioro",
    "Jezioro Rotcze" to "Jezioro", "Jezioro Dubeczyńskie" to "Jezioro", "Jezioro Płotycze" to "Jezioro",
    "Jezioro Syczyn" to "Jezioro", "Jezioro Święte (NO KILL)" to "Jezioro", "Jezioro Słone" to "Jezioro",
    "Jezioro Lipieniec" to "Jezioro", "Jezioro Berdyszcze" to "Jezioro", "Jezioro Wereszczyńskie" to "Jezioro",
    "Jezioro Krychowskie" to "Jezioro", "Starorzecze Starosiele" to "Starorzecze", "Starorzecze Deusze" to "Starorzecze",
    "Starorzecze Pompka" to "Starorzecze", "Zbiornik Wytyczno" to "Zbiornik", "Zbiornik Husynne" to "Zbiornik",
    "Zbiornik Stańków" to "Zbiornik", "Zbiornik Żółtańce Duży" to "Zbiornik", "Zbiornik Żółtańce Mały" to "Zbiornik",
    "Zbiornik Staw" to "Zbiornik", "Zbiornik Tuligłowy" to "Zbiornik", "Niwa I w Sawinie" to "Zbiornik",
    "Niwa II w Sawinie" to "Zbiornik", "Zbiornik Zahajki" to "Zbiornik", "Zbiornik Dubienka" to "Zbiornik",
    "Zbiornik Siennica Różana" to "Zbiornik", "Glinianki Horodyszcze" to "Inna woda", "Glinianka Pawłów" to "Inna woda",
    "Torfianki Ruda-Huta" to "Inna woda", "Torfianki Dubeczno" to "Inna woda", "Glinianki Horodyszcze Małe (NO KILL)" to "Inna woda",
).map { (name, category) ->
    val slug = Normalizer.normalize(name, Normalizer.Form.NFD)
        .replace(Regex("\\p{Mn}+"), "")
        .lowercase(Locale.ROOT)
        .replace(Regex("[^a-z0-9]+"), "-")
        .trim('-')
    val id = "pzw-chelm-$slug"
    Fishery(id = id, name = name, category = category, source = "PZW Chełm")
}
