namespace eft_where_am_i.Classes
{
    internal static class InjectedScripts
    {
        private static readonly string ScriptDirectory = Path.Combine(
            AppContext.BaseDirectory, "assets", "js", "inject");

        public static string DeadZoneAutoPan => Read("dead-zone-auto-pan.js");
        public static string MarkerPosition => Read("marker-position.js");
        public static string FloorPolygonOverlay => Read("floor-polygon-overlay.js");
        public static string FloorEditorUi => Read("floor-editor-ui.js");

        public static string DirectionIndicators()
        {
            string svgPath = Path.Combine(
                AppContext.BaseDirectory, "assets", "images", "direction-indicator.svg");
            string svgDataUrl = "data:image/svg+xml;base64," + Convert.ToBase64String(File.ReadAllBytes(svgPath));

            return $"({Read("direction-indicators.js")})('{svgDataUrl}');";
        }

        public static string FloorCalibration(double scaleX, double scaleY, double offsetX, double offsetY)
        {
            return FormattableString.Invariant(
                $"({Read("floor-calibration.js")})({scaleX}, {scaleY}, {offsetX}, {offsetY});");
        }

        private static string Read(string fileName) => File.ReadAllText(Path.Combine(ScriptDirectory, fileName));
    }
}
