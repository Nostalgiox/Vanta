#pragma once

#include <string>
#include <vector>

namespace vanta::process
{

    struct ProcessInfo
    {
        int pid = 0;
        std::string name;
        std::string path;
    };

    class ProcessManager
    {
    public:
        ProcessManager();
        ~ProcessManager();

        ProcessManager(const ProcessManager &) = delete;
        ProcessManager &operator=(const ProcessManager &) = delete;

        std::vector<ProcessInfo> list() const;

        // Wiąże silnik z procesem. Rzuca std::runtime_error z kodem błędu:
        // invalid_pid, process_not_found, attach_failed, unsupported_platform.
        ProcessInfo attach(int pid);

        // Zwraca true, jeśli odpięto proces; false, gdy nic nie było podpięte.
        bool detach();

        int attachedPid() const;
        std::string attachedName() const;

    private:
        int attachedPid_ = -1;
        std::string attachedName_;

#ifdef _WIN32
        void *handle_ = nullptr;
#endif
    };

}
