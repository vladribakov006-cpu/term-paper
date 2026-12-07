const router = require('express').Router();
const controller = require('../controllers/roomController');
const auth = require('../middleware/auth');
router.get('/', controller.getAllRooms);
router.get('/:id', controller.getRoomById);
router.post('/', auth, controller.createRoom);
router.put('/:id', auth, controller.updateRoom);
router.delete('/:id', auth, controller.deleteRoom);
module.exports = router;
