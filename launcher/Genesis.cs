using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;
using System.Reflection;

[assembly: AssemblyTitle("Genesis · 河谷纪元")]
[assembly: AssemblyDescription("进入河谷")]
[assembly: AssemblyProduct("Genesis")]
[assembly: AssemblyVersion("2.1.0.0")]

internal static class Genesis {
    [STAThread]
    static int Main(string[] args) {
        bool check = args.Length == 1 && args[0] == "--verify";
        string home = AppDomain.CurrentDomain.BaseDirectory;
        if (!File.Exists(Path.Combine(home, "start.mjs")))
            home = Path.Combine(home, "Genesis-Godot");
        try {
            if (!File.Exists(Path.Combine(home, "start.mjs")))
                throw new FileNotFoundException("请把游戏入口放回 start.mjs 所在的游戏文件夹。");
            string node = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "nodejs", "node.exe");
            var start = new ProcessStartInfo {
                FileName = File.Exists(node) ? node : "node.exe",
                Arguments = "--disable-warning=ExperimentalWarning start.mjs" +
                    (check ? " --play-check --edge --compact" : ""),
                UseShellExecute = false, WorkingDirectory = home, CreateNoWindow = true,
                RedirectStandardError = true, RedirectStandardOutput = true
            };
            using (var p = new Process()) {
                p.StartInfo = start;
                p.OutputDataReceived += (s,e) => {};
                p.ErrorDataReceived += (s,e) => {};
                p.Start();
                p.BeginErrorReadLine();
                p.BeginOutputReadLine();
                p.WaitForExit();
                if (p.ExitCode != 0 && !check)
                    MessageBox.Show("游戏意外退出。可以双击游戏文件夹内的 Start-Genesis-Godot.cmd 查看启动信息。\n\n最近一次保存的进度仍在本机。", "Genesis · 河谷纪元", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return p.ExitCode;
            }
        } catch (Exception e) {
            if (!check) MessageBox.Show("无法启动游戏。请检查本机已安装的 Node.js 和 Godot。\n\n" + e.Message, "Genesis · 河谷纪元", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }
}
