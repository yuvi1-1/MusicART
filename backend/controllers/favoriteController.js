const Favorite = require("../models/Favorite");
const albums = require("../services/albums");

async function addFavorite(req, res) {
  const album = await albums.getAlbum(String(req.body?.albumId ?? ""));

  // Saving twice is harmless: the second time finds the first.
  const favorite = await Favorite.findOneAndUpdate(
    { user: req.user._id, albumId: album.albumId },
    {
      $setOnInsert: {
        albumName: album.name,
        artistName: album.artistName,
        artworkUrl: album.artworkUrl,
        genre: album.genre,
        albumUrl: album.albumUrl,
      },
    },
    { upsert: true, returnDocument: "after" }
  );
  res.status(201).json({ favorite });
}

async function getMyFavorites(req, res) {
  const favorites = await Favorite.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({ favorites });
}

async function removeFavorite(req, res) {
  await Favorite.deleteOne({ user: req.user._id, albumId: req.params.albumId });
  res.json({ message: "Album removed from your list" });
}

module.exports = {
  addFavorite,
  getMyFavorites,
  removeFavorite,
};
