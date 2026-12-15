#include "vanta/process/ProcessManager.hpp"

#include <iostream>
#include <stdexcept>
#include <string>

#ifdef _WIN32
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <windows.h>
#else
#include <unistd.h>
#endif

using namespace vanta::process;

namespace
{

    int failures = 0;

    void check(bool condition, const std::string &message)
    {
        if (!condition)
        {
            std::cerr << "FAILED: " << message << std::endl;
            ++failures;
        }
    }

    int currentPid()
    {
#ifdef _WIN32
        return static_cast<int>(GetCurrentProcessId());
#else
        return static_cast<int>(getpid());
#endif
    }

    void expectAttachError(
        ProcessManager &manager,
        int pid,
        const std::string &expected)
    {
        bool matched = false;

        try
        {
            manager.attach(pid);
        }
        catch (const std::runtime_error &error)
        {
            matched = std::string(error.what()) == expected;

            if (!matched)
            {
                std::cerr << "unexpected error: " << error.what()
                          << ", expected: " << expected << std::endl;
            }
        }

        check(matched, "attach(" + std::to_string(pid) + ") -> " + expected);
    }

}

int main()
{
    ProcessManager manager;

    check(manager.attachedPid() == -1, "initially not attached");
    check(!manager.detach(), "detach when not attached returns false");

    // Lista procesów zawiera bieżący proces.
    try
    {
        const auto processes = manager.list();

        check(!processes.empty(), "process list is not empty");

        bool foundSelf = false;

        for (const auto &process : processes)
        {
            if (process.pid == currentPid())
            {
                foundSelf = true;
                check(!process.name.empty(), "own process has a name");
            }
        }

        check(foundSelf, "process list contains current process");
    }
    catch (const std::exception &error)
    {
        check(false, std::string("list threw: ") + error.what());
    }

    // Attach i detach bieżącego procesu.
    try
    {
        const auto info = manager.attach(currentPid());

        check(info.pid == currentPid() && !info.name.empty(),
              "attach returns own process info");
        check(manager.attachedPid() == currentPid() &&
                  !manager.attachedName().empty(),
              "manager reports attached process");
        check(manager.detach(), "detach returns true");
        check(manager.attachedPid() == -1 && manager.attachedName().empty(),
              "detach resets state");
        check(!manager.detach(), "second detach returns false");
    }
    catch (const std::exception &error)
    {
        check(false, std::string("attach self threw: ") + error.what());
    }

    // Błędy attach.
    expectAttachError(manager, 0, "invalid_pid");
    expectAttachError(manager, -5, "invalid_pid");
    expectAttachError(manager, 2147483647, "process_not_found");

    if (failures > 0)
    {
        std::cerr << failures << " process test(s) failed!" << std::endl;
        return 1;
    }

    std::cout << "All process manager tests passed!" << std::endl;
    return 0;
}
