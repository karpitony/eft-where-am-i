namespace eft_where_am_i.Classes
{
    public class Constants
    {
        public const string HIDE_SHOW_PANEL_BUTTON_SELECTOR =
            ".panel_top button[aria-label=\"Hide panels\"], " +
            ".panel_top button[aria-label=\"Show panels\"], " +
            ".panel_top .toolbar-group.view-tools > .hint-root:first-child > button";

        public const string FULL_SCREEN_BUTTON_SELECTOR =
            ".panel_top button[aria-label=\"Full screen\"], " +
            ".panel_top button[aria-label=\"Exit full screen\"], " +
            ".panel_top .toolbar-group.view-tools > .hint-root:nth-child(2) > button";

        public const string WHERE_AM_I_INPUT_SELECTOR =
            "#map-position-file, " +
            ".panel_top .position-controls > input[type=\"text\"], " +
            ".panel_top .d-flex.ml-15 > input[type=\"text\"]";

        public const string HEADER_SELECTOR = "header.maps-site-chrome";
    }
}
