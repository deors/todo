package com.deors.todo

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.ui.Modifier

internal fun taskSummary(count: Int) = when (count) {
    0 -> "No tasks yet"
    1 -> "1 task"
    else -> "$count tasks"
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                Surface(modifier = Modifier.safeDrawingPadding()) {
                    Text(taskSummary(0))
                }
            }
        }
    }
}
