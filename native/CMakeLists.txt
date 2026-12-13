cmake_minimum_required(VERSION 3.20)
project(afterimage C)

set(CMAKE_C_STANDARD 11)
set(CMAKE_C_STANDARD_REQUIRED ON)

set(AFTERIMAGE_SOURCES
    src/main.c
    src/config.c
    src/portable.c
    src/telemetry.c
    src/spsc.c
)

add_executable(afterimage-run ${AFTERIMAGE_SOURCES})
target_include_directories(afterimage-run PRIVATE include)

if(QNX)
    add_compile_definitions(_QNX_SOURCE)
    target_sources(afterimage-run PRIVATE qnx/qnx_engine.c)
    target_link_libraries(afterimage-run PRIVATE m)
else()
    target_sources(afterimage-run PRIVATE src/qnx_stub.c)
endif()

if(MSVC)
    target_compile_options(afterimage-run PRIVATE /W4)
else()
    target_compile_options(afterimage-run PRIVATE -Wall -Wextra -Wpedantic)
endif()

if(MINGW)
    target_link_options(afterimage-run PRIVATE -static)
endif()

enable_testing()

add_executable(afterimage-tests
    tests/test_core.c
    src/config.c
    src/portable.c
    src/spsc.c
    src/telemetry.c
    src/qnx_stub.c
)
target_include_directories(afterimage-tests PRIVATE include)
if(MSVC)
    target_compile_options(afterimage-tests PRIVATE /W4)
else()
    target_compile_options(afterimage-tests PRIVATE -Wall -Wextra -Wpedantic)
endif()
if(MINGW)
    target_link_options(afterimage-tests PRIVATE -static)
endif()

add_test(NAME afterimage-core COMMAND afterimage-tests)
