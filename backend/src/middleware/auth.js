const db = require('../db');

async function authMiddleware(req, res, next){
  const header = req.headers['authorization'] || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : (req.body.token || req.query.token || null);

  if(!token) return res.status(401).json({ status: 'error', message: 'Login required' });

  const conn = await db.getConnection();
  try{
    const [rows] = await conn.execute("SELECT * FROM login_token WHERE token=? AND status IN ('1','3')", [token]);
    if(!rows || rows.length === 0){
      conn.release();
      return res.status(401).json({ status: 'error', message: 'Session expired' });
    }

    const data = rows[0];
    const user_id = data.user_id;

    const [userRows] = await conn.execute("SELECT * FROM user_data WHERE id=? AND status='1'", [user_id]);
    if(!userRows || userRows.length === 0){
      conn.release();
      return res.status(401).json({ status: 'error', message: 'Session expired' });
    }

    if(data.status === '3'){
      req.auth = { user: user_id, otp: true };
    } else {
      req.auth = { user: user_id };
    }

    conn.release();
    return next();
  }catch(err){
    try{ conn.release(); }catch(e){}
    return res.status(500).json({ status: 'error', message: 'Auth error' });
  }
}

module.exports = authMiddleware;
