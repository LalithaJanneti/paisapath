import axios from 'axios';
export const api = axios.create({baseURL:import.meta.env.VITE_API_URL || 'http://localhost:4000/api'});
api.interceptors.request.use(config=>{const token=localStorage.getItem('paisapath_token');if(token)config.headers.Authorization=`Bearer ${token}`;return config;});
export const money=(n:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(Number(n||0));
const localDateKey=(date=new Date())=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
export const currentMonth=()=>localDateKey().slice(0,7);
export const dateToday=()=>localDateKey();
