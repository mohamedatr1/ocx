package dev.ocx.remote

import android.app.Application
import android.content.Context
import dev.ocx.remote.data.AndroidDeviceKeyStore
import dev.ocx.remote.data.NotificationCenter
import dev.ocx.remote.data.RemoteRepository
import dev.ocx.remote.data.SecureStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob

class AppContainer(context: Context) {
    val store = SecureStore(context)
    val keyStore = AndroidDeviceKeyStore()
    val notifications = NotificationCenter(context, store)
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    val repository = RemoteRepository(store, keyStore, notifications, scope)
}

class OcxRemoteApp : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
    }
}
