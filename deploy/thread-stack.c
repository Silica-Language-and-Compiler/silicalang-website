/* Gives the server's threads room for their thread-local storage on Linux.
 *
 * Silica starts a dangerous actor's thread with a 128 KiB stack, and glibc takes the program's static
 * thread-local storage out of that stack. The server links Silica's sockets library and extension-io,
 * and each keeps a 64 KiB buffer per thread: 131,696 bytes of thread-local storage with the small
 * ones, more than the whole stack. pthread_create then fails, and the server stops with "the thread
 * of a dangerous actor could not be created" (exit 71).
 *
 * Loaded with LD_PRELOAD, this adds the missing room to every stack size the program asks for. Remove
 * it, here and in provision.sh, silicalang.service and scripts/ci.sh, once extension-io or the Silica
 * runtime no longer needs it.
 *
 *   cc -shared -fPIC -O2 -o thread-stack.so thread-stack.c
 */
#define _GNU_SOURCE
#include <dlfcn.h>
#include <pthread.h>

int pthread_attr_setstacksize(pthread_attr_t *attr, size_t size) {
    int (*next)(pthread_attr_t *, size_t) = dlsym(RTLD_NEXT, "pthread_attr_setstacksize");
    return next(attr, size + 256 * 1024);
}
