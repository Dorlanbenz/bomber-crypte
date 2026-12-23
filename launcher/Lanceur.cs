// Lanceur de BomberCrypte : sert le jeu embarqué sur localhost et ouvre une fenêtre dédiée.
using System; using System.Collections.Generic; using System.Diagnostics; using System.IO; using System.IO.Compression;
using System.Net; using System.Reflection; using System.Text; using System.Threading; using System.Windows.Forms;
[assembly: AssemblyTitle("BomberCrypte")] [assembly: AssemblyProduct("BomberCrypte")] [assembly: AssemblyVersion("1.0.0.0")]

static class Lanceur {
  // Port fixe : le navigateur range la sauvegarde par adresse, elle doit rester la même.
  const string Url = "http://localhost:47615/";
  static readonly Dictionary<string, byte[]> Files = new Dictionary<string, byte[]>();
  static long lastPing = DateTime.UtcNow.Ticks;

  static void Load() {
    using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("jeu.pak")) using (var r = new BinaryReader(s, Encoding.UTF8)) {
      int n = r.ReadInt32();
      for (int i = 0; i < n; i++) { int l = r.ReadInt32(); string name = Encoding.UTF8.GetString(r.ReadBytes(l)); int size = r.ReadInt32(); Files[name] = r.ReadBytes(size); }
    }
  }
  static string Mime(string p) {
    switch (Path.GetExtension(p).ToLowerInvariant()) {
      case ".html": return "text/html; charset=utf-8"; case ".js": return "text/javascript"; case ".css": return "text/css"; case ".json": return "application/json";
      case ".png": return "image/png"; case ".jpg": return "image/jpeg"; case ".webp": return "image/webp"; case ".svg": return "image/svg+xml";
      case ".woff2": return "font/woff2"; case ".woff": return "font/woff"; case ".glb": return "model/gltf-binary"; default: return "application/octet-stream";
    }
  }
  static void Serve(object o) {
    var c = (HttpListenerContext)o;
    try {
      string p = Uri.UnescapeDataString(c.Request.Url.AbsolutePath).TrimStart('/'); if (p == "") p = "index.html";
      Interlocked.Exchange(ref lastPing, DateTime.UtcNow.Ticks); byte[] d;
      if (p == "ping") { c.Response.StatusCode = 204; }
      else if (Files.TryGetValue(p, out d)) { c.Response.ContentType = Mime(p); c.Response.AddHeader("Content-Encoding", "gzip"); c.Response.AddHeader("Cache-Control", "no-cache"); c.Response.ContentLength64 = d.Length; c.Response.OutputStream.Write(d, 0, d.Length); }
      else c.Response.StatusCode = 404;
      c.Response.Close();
    } catch { }
  }
  static string Browser() {
    foreach (var root in new[] { Environment.GetEnvironmentVariable("ProgramW6432"), Environment.GetEnvironmentVariable("ProgramFiles(x86)"), Environment.GetEnvironmentVariable("LOCALAPPDATA") })
      if (root != null) { var f = Path.Combine(root, @"Google\Chrome\Application\chrome.exe"); if (File.Exists(f)) return f; }
    foreach (var root in new[] { Environment.GetEnvironmentVariable("ProgramFiles(x86)"), Environment.GetEnvironmentVariable("ProgramW6432") })
      if (root != null) { var f = Path.Combine(root, @"Microsoft\Edge\Application\msedge.exe"); if (File.Exists(f)) return f; }
    return null;
  }
  // Données à côté de l'exe (sauvegarde comprise) ; dossier temporaire si l'emplacement est protégé.
  static string DataDir() {
    string d = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "BomberCrypte-donnees");
    try { Directory.CreateDirectory(d); string t = Path.Combine(d, "essai.tmp"); File.WriteAllText(t, ""); File.Delete(t); return d; }
    catch { d = Path.Combine(Path.GetTempPath(), "BomberCrypte-donnees"); Directory.CreateDirectory(d); return d; }
  }
  static Process Open(string extra) {
    string b = Browser(); if (b == null) { Process.Start(Url); return null; }
    return Process.Start(new ProcessStartInfo(b, "--app=" + Url + " --user-data-dir=\"" + DataDir() + "\" --start-maximized --force_high_performance_gpu --autoplay-policy=no-user-gesture-required --no-first-run --no-default-browser-check --disable-extensions --disable-sync --disable-background-networking --disable-component-update --disk-cache-size=1048576 " + extra) { UseShellExecute = false });
  }
  [STAThread] static void Main(string[] args) {
    string extra = string.Join(" ", args); bool first;
    using (var one = new Mutex(true, "BomberCrypte-lanceur", out first)) {
      if (!first) { Open(extra); return; }
      var h = new HttpListener(); h.Prefixes.Add(Url);
      try { Load(); h.Start(); } catch (Exception e) { MessageBox.Show("BomberCrypte n'a pas pu démarrer.\n\n" + e.Message, "BomberCrypte", MessageBoxButtons.OK, MessageBoxIcon.Error); return; }
      var t = new Thread(() => { while (h.IsListening) { try { ThreadPool.QueueUserWorkItem(Serve, h.GetContext()); } catch { break; } } }); t.IsBackground = true; t.Start();
      Process p = null; try { p = Open(extra); } catch { Process.Start(Url); }
      if (p != null) p.WaitForExit();
      // Navigateur par défaut, ou fenêtre déjà ouverte : on reste tant que la page donne signe de vie.
      while (p == null ? DateTime.UtcNow.Ticks - Interlocked.Read(ref lastPing) < TimeSpan.TicksPerMinute * 4 : DateTime.UtcNow.Ticks - Interlocked.Read(ref lastPing) < TimeSpan.TicksPerSecond * 25) Thread.Sleep(1000);
      h.Stop();
    }
  }
}
