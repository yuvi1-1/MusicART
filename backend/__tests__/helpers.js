const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-secret";

const me = { _id: "u1", username: "yuvi" };
const album = { albumId: "42", albumName: "DAMN.", artistName: "Kendrick Lamar", artworkUrl: "https://img/a.jpg" };

// Makes the JWT guard accept the request as user `me`.
function authAs(User) {
  User.findById.mockReturnValue({ select: jest.fn().mockResolvedValue(me) });
  return `Bearer ${jwt.sign({ id: me._id }, "test-secret")}`;
}

module.exports = { me, album, authAs };
