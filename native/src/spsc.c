#include "afterimage.h"

#include <stdlib.h>
#include <string.h>

int ai_spsc_init(ai_spsc* queue, uint32_t capacity) {
    if (!queue || capacity == 0) return 0;
    queue->data = (uint32_t*)calloc(capacity, sizeof(uint32_t));
    if (!queue->data) return 0;
    queue->capacity = capacity;
    atomic_init(&queue->head, 0);
    atomic_init(&queue->tail, 0);
    return 1;
}

void ai_spsc_destroy(ai_spsc* queue) {
    if (!queue) return;
    free(queue->data);
    queue->data = NULL;
    queue->capacity = 0;
}

int ai_spsc_push(ai_spsc* queue, uint32_t value) {
    const uint32_t tail = atomic_load_explicit(&queue->tail, memory_order_relaxed);
    const uint32_t head = atomic_load_explicit(&queue->head, memory_order_acquire);
    if (tail - head >= queue->capacity) return 0;
    queue->data[tail % queue->capacity] = value;
    atomic_store_explicit(&queue->tail, tail + 1, memory_order_release);
    return 1;
}

int ai_spsc_pop(ai_spsc* queue, uint32_t* value) {
    const uint32_t head = atomic_load_explicit(&queue->head, memory_order_relaxed);
    const uint32_t tail = atomic_load_explicit(&queue->tail, memory_order_acquire);
    if (head == tail) return 0;
    *value = queue->data[head % queue->capacity];
    atomic_store_explicit(&queue->head, head + 1, memory_order_release);
    return 1;
}

uint32_t ai_spsc_depth(const ai_spsc* queue) {
    const uint32_t tail = atomic_load_explicit(&queue->tail, memory_order_acquire);
    const uint32_t head = atomic_load_explicit(&queue->head, memory_order_acquire);
    return tail - head;
}
