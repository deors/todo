package com.deors.todo

import org.junit.Assert.assertEquals
import org.junit.Test

class TaskSummaryTest {
    @Test
    fun newListShowsEmptyState() {
        assertEquals("No tasks yet", taskSummary(0))
    }
}
