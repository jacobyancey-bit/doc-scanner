import os
from PIL import Image, ImageDraw

def update_android_res():
    base_dir = r"C:\Users\jacob\Projects\doc-scanner"
    src_icon = os.path.join(base_dir, "assets", "playstore", "icon-512.png")
    res_dir = os.path.join(base_dir, "android", "app", "src", "main", "res")

    if not os.path.exists(src_icon):
        print(f"Source icon not found: {src_icon}")
        return

    icon_img = Image.open(src_icon).convert("RGBA")

    # 1. Update splashscreen_logo in drawable-*
    splash_sizes = {
        "drawable-mdpi": 288,
        "drawable-hdpi": 432,
        "drawable-xhdpi": 576,
        "drawable-xxhdpi": 864,
        "drawable-xxxhdpi": 1152,
    }

    for folder, size in splash_sizes.items():
        folder_path = os.path.join(res_dir, folder)
        os.makedirs(folder_path, exist_ok=True)
        out_path = os.path.join(folder_path, "splashscreen_logo.png")

        # Create transparent canvas with centered icon taking ~75% of dimension
        canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        icon_size = int(size * 0.75)
        resized_icon = icon_img.resize((icon_size, icon_size), Image.Resampling.LANCZOS)
        offset = (size - icon_size) // 2
        canvas.paste(resized_icon, (offset, offset), resized_icon)
        canvas.save(out_path, format="PNG", optimize=True)
        print(f"Updated splashscreen_logo: {out_path} ({size}x{size})")

    # 2. Update mipmap launcher icons
    mipmap_configs = {
        "mipmap-mdpi": (48, 108),
        "mipmap-hdpi": (72, 162),
        "mipmap-xhdpi": (96, 216),
        "mipmap-xxhdpi": (144, 324),
        "mipmap-xxxhdpi": (192, 432),
    }

    for folder, (launcher_size, fg_size) in mipmap_configs.items():
        folder_path = os.path.join(res_dir, folder)
        os.makedirs(folder_path, exist_ok=True)

        # Standard square launcher
        launcher_out = os.path.join(folder_path, "ic_launcher.webp")
        sq_img = icon_img.resize((launcher_size, launcher_size), Image.Resampling.LANCZOS)
        sq_img.save(launcher_out, format="WEBP", quality=95)

        # Round launcher
        round_out = os.path.join(folder_path, "ic_launcher_round.webp")
        round_mask = Image.new("L", (launcher_size, launcher_size), 0)
        draw = ImageDraw.Draw(round_mask)
        draw.ellipse((0, 0, launcher_size, launcher_size), fill=255)
        round_img = Image.new("RGBA", (launcher_size, launcher_size), (0, 0, 0, 0))
        round_img.paste(sq_img, (0, 0), round_mask)
        round_img.save(round_out, format="WEBP", quality=95)

        # Foreground for adaptive icon (safe zone ~65% of canvas)
        fg_out = os.path.join(folder_path, "ic_launcher_foreground.webp")
        fg_canvas = Image.new("RGBA", (fg_size, fg_size), (0, 0, 0, 0))
        safe_size = int(fg_size * 0.65)
        safe_icon = icon_img.resize((safe_size, safe_size), Image.Resampling.LANCZOS)
        fg_offset = (fg_size - safe_size) // 2
        fg_canvas.paste(safe_icon, (fg_offset, fg_offset), safe_icon)
        fg_canvas.save(fg_out, format="WEBP", quality=95)

        print(f"Updated launcher icons for {folder}: {launcher_size}x{launcher_size}")

if __name__ == "__main__":
    update_android_res()
    print("All Android native splash and launcher icons updated successfully!")
