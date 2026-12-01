const axios = require('axios');

async function getVTUToken(){
  const url = 'https://vtu.ng/wp-json/jwt-auth/v1/token';
  const data = {
    username: process.env.VTU_USERNAME || 'mkvictor579@gmail.com',
    password: process.env.VTU_PASSWORD || 'mkyde1123'
  };

  try{
    const resp = await axios.post(url, data, { headers: { 'Content-Type': 'application/json' } });
    return resp.data && resp.data.token ? resp.data.token : false;
  }catch(err){
    return false;
  }
}

module.exports = { getVTUToken };
